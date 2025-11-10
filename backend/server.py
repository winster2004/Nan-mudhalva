from fastapi import FastAPI, APIRouter, HTTPException, Request, Depends, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest
from emergentintegrations.llm.chat import LlmChat, UserMessage
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
import io
import base64

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_HOURS = 168

# Stripe Configuration
STRIPE_API_KEY = os.environ.get('STRIPE_API_KEY')

# LLM Configuration
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

security = HTTPBearer()

app = FastAPI()
api_router = APIRouter(prefix="/api")

# ===== MODELS =====

class UserRole(BaseModel):
    role: str = "student"  # student, instructor, admin

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    role: str = "student"
    bio: Optional[str] = None
    profile_image: Optional[str] = None
    enrolled_courses: List[str] = Field(default_factory=list)
    created_courses: List[str] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str = "student"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class VideoLesson(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    youtube_url: str
    duration: int  # in minutes
    order: int

class Quiz(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    questions: List[Dict[str, Any]]
    passing_score: int = 70

class Assignment(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    due_date: Optional[datetime] = None

class Course(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    instructor_id: str
    instructor_name: str
    price: float = 0.0
    category: str
    level: str  # beginner, intermediate, advanced
    thumbnail: Optional[str] = None
    videos: List[VideoLesson] = Field(default_factory=list)
    quizzes: List[Quiz] = Field(default_factory=list)
    assignments: List[Assignment] = Field(default_factory=list)
    total_duration: int = 0
    enrolled_count: int = 0
    rating: float = 0.0
    reviews_count: int = 0
    is_published: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CourseCreate(BaseModel):
    title: str
    description: str
    price: float
    category: str
    level: str
    thumbnail: Optional[str] = None

class Enrollment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    student_id: str
    course_id: str
    progress: Dict[str, Any] = Field(default_factory=dict)
    completed_videos: List[str] = Field(default_factory=list)
    quiz_scores: Dict[str, int] = Field(default_factory=dict)
    overall_progress: float = 0.0
    completed: bool = False
    enrolled_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    completed_at: Optional[datetime] = None

class Review(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    course_id: str
    user_id: str
    user_name: str
    rating: int
    comment: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ReviewCreate(BaseModel):
    rating: int
    comment: str

class DiscussionThread(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    course_id: str
    user_id: str
    user_name: str
    title: str
    content: str
    replies: List[Dict[str, Any]] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DiscussionCreate(BaseModel):
    title: str
    content: str

class ReplyCreate(BaseModel):
    content: str

class Certificate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    course_id: str
    course_title: str
    user_name: str
    issued_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    certificate_number: str = Field(default_factory=lambda: str(uuid.uuid4())[:8].upper())

class PaymentTransaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str
    user_id: str
    course_id: str
    amount: float
    currency: str
    payment_status: str
    metadata: Dict[str, Any]
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ===== HELPER FUNCTIONS =====

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, email: str, role: str) -> str:
    payload = {
        'user_id': user_id,
        'email': email,
        'role': role,
        'exp': datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid token")

def generate_certificate_pdf(user_name: str, course_title: str, completion_date: str, cert_number: str) -> str:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter)
    styles = getSampleStyleSheet()
    story = []
    
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=36,
        textColor=colors.HexColor('#1a56db'),
        spaceAfter=30,
        alignment=1
    )
    
    story.append(Spacer(1, 1.5*inch))
    story.append(Paragraph("Certificate of Completion", title_style))
    story.append(Spacer(1, 0.5*inch))
    
    content_style = ParagraphStyle(
        'Content',
        parent=styles['Normal'],
        fontSize=16,
        alignment=1
    )
    
    story.append(Paragraph(f"This certifies that", content_style))
    story.append(Spacer(1, 0.2*inch))
    story.append(Paragraph(f"<b>{user_name}</b>", ParagraphStyle('Name', parent=content_style, fontSize=24, textColor=colors.HexColor('#1a56db'))))
    story.append(Spacer(1, 0.2*inch))
    story.append(Paragraph(f"has successfully completed the course", content_style))
    story.append(Spacer(1, 0.2*inch))
    story.append(Paragraph(f"<b>{course_title}</b>", ParagraphStyle('Course', parent=content_style, fontSize=20)))
    story.append(Spacer(1, 0.3*inch))
    story.append(Paragraph(f"Date: {completion_date}", content_style))
    story.append(Spacer(1, 0.1*inch))
    story.append(Paragraph(f"Certificate No: {cert_number}", content_style))
    
    doc.build(story)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    
    return base64.b64encode(pdf_bytes).decode('utf-8')

# ===== AUTHENTICATION ROUTES =====

@api_router.post("/auth/register")
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = User(
        email=user_data.email,
        name=user_data.name,
        role=user_data.role
    )
    
    user_dict = user.model_dump()
    user_dict['password'] = hash_password(user_data.password)
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    
    await db.users.insert_one(user_dict)
    
    token = create_token(user.id, user.email, user.role)
    
    return {"token": token, "user": user.model_dump()}

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email})
    if not user or not verify_password(credentials.password, user['password']):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user['id'], user['email'], user['role'])
    
    user_data = {k: v for k, v in user.items() if k not in ['_id', 'password']}
    
    return {"token": token, "user": user_data}

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    user = await db.users.find_one({"id": current_user['user_id']}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

# ===== COURSE ROUTES =====

@api_router.post("/courses", dependencies=[Depends(get_current_user)])
async def create_course(course_data: CourseCreate, current_user: dict = Depends(get_current_user)):
    if current_user['role'] not in ['instructor', 'admin']:
        raise HTTPException(status_code=403, detail="Only instructors can create courses")
    
    user = await db.users.find_one({"id": current_user['user_id']}, {"_id": 0})
    
    course = Course(
        title=course_data.title,
        description=course_data.description,
        instructor_id=current_user['user_id'],
        instructor_name=user['name'],
        price=course_data.price,
        category=course_data.category,
        level=course_data.level,
        thumbnail=course_data.thumbnail
    )
    
    course_dict = course.model_dump()
    course_dict['created_at'] = course_dict['created_at'].isoformat()
    course_dict['updated_at'] = course_dict['updated_at'].isoformat()
    
    await db.courses.insert_one(course_dict)
    
    await db.users.update_one(
        {"id": current_user['user_id']},
        {"$push": {"created_courses": course.id}}
    )
    
    return course.model_dump()

@api_router.get("/courses")
async def get_courses(
    category: Optional[str] = None,
    level: Optional[str] = None,
    search: Optional[str] = None,
    instructor_id: Optional[str] = None
):
    filter_query = {"is_published": True}
    
    if category:
        filter_query['category'] = category
    if level:
        filter_query['level'] = level
    if instructor_id:
        filter_query['instructor_id'] = instructor_id
    if search:
        filter_query['$or'] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}}
        ]
    
    courses = await db.courses.find(filter_query, {"_id": 0}).to_list(1000)
    return courses

@api_router.get("/courses/{course_id}")
async def get_course(course_id: str):
    course = await db.courses.find_one({"id": course_id}, {"_id": 0})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    return course

@api_router.put("/courses/{course_id}", dependencies=[Depends(get_current_user)])
async def update_course(course_id: str, course_data: Dict[str, Any], current_user: dict = Depends(get_current_user)):
    course = await db.courses.find_one({"id": course_id}, {"_id": 0})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    
    if course['instructor_id'] != current_user['user_id'] and current_user['role'] != 'admin':
        raise HTTPException(status_code=403, detail="Not authorized")
    
    course_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.courses.update_one({"id": course_id}, {"$set": course_data})
    
    updated_course = await db.courses.find_one({"id": course_id}, {"_id": 0})
    return updated_course

@api_router.delete("/courses/{course_id}", dependencies=[Depends(get_current_user)])
async def delete_course(course_id: str, current_user: dict = Depends(get_current_user)):
    course = await db.courses.find_one({"id": course_id}, {"_id": 0})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    
    if course['instructor_id'] != current_user['user_id'] and current_user['role'] != 'admin':
        raise HTTPException(status_code=403, detail="Not authorized")
    
    await db.courses.delete_one({"id": course_id})
    return {"message": "Course deleted successfully"}

# ===== ENROLLMENT ROUTES =====

@api_router.post("/courses/{course_id}/enroll", dependencies=[Depends(get_current_user)])
async def enroll_course(course_id: str, current_user: dict = Depends(get_current_user)):
    course = await db.courses.find_one({"id": course_id}, {"_id": 0})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    
    existing_enrollment = await db.enrollments.find_one({
        "student_id": current_user['user_id'],
        "course_id": course_id
    })
    
    if existing_enrollment:
        raise HTTPException(status_code=400, detail="Already enrolled")
    
    if course['price'] > 0:
        raise HTTPException(status_code=402, detail="Payment required for this course")
    
    enrollment = Enrollment(
        student_id=current_user['user_id'],
        course_id=course_id
    )
    
    enrollment_dict = enrollment.model_dump()
    enrollment_dict['enrolled_at'] = enrollment_dict['enrolled_at'].isoformat()
    
    await db.enrollments.insert_one(enrollment_dict)
    
    await db.users.update_one(
        {"id": current_user['user_id']},
        {"$push": {"enrolled_courses": course_id}}
    )
    
    await db.courses.update_one(
        {"id": course_id},
        {"$inc": {"enrolled_count": 1}}
    )
    
    return enrollment.model_dump()

@api_router.get("/enrollments/my", dependencies=[Depends(get_current_user)])
async def get_my_enrollments(current_user: dict = Depends(get_current_user)):
    enrollments = await db.enrollments.find(
        {"student_id": current_user['user_id']},
        {"_id": 0}
    ).to_list(1000)
    
    for enrollment in enrollments:
        course = await db.courses.find_one({"id": enrollment['course_id']}, {"_id": 0})
        enrollment['course'] = course
    
    return enrollments

@api_router.get("/enrollments/{course_id}", dependencies=[Depends(get_current_user)])
async def get_enrollment(course_id: str, current_user: dict = Depends(get_current_user)):
    enrollment = await db.enrollments.find_one({
        "student_id": current_user['user_id'],
        "course_id": course_id
    }, {"_id": 0})
    
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment not found")
    
    return enrollment

@api_router.put("/enrollments/{course_id}/progress", dependencies=[Depends(get_current_user)])
async def update_progress(course_id: str, progress_data: Dict[str, Any], current_user: dict = Depends(get_current_user)):
    enrollment = await db.enrollments.find_one({
        "student_id": current_user['user_id'],
        "course_id": course_id
    })
    
    if not enrollment:
        raise HTTPException(status_code=404, detail="Enrollment not found")
    
    await db.enrollments.update_one(
        {"student_id": current_user['user_id'], "course_id": course_id},
        {"$set": progress_data}
    )
    
    updated_enrollment = await db.enrollments.find_one({
        "student_id": current_user['user_id'],
        "course_id": course_id
    }, {"_id": 0})
    
    return updated_enrollment

# ===== REVIEW ROUTES =====

@api_router.post("/courses/{course_id}/reviews", dependencies=[Depends(get_current_user)])
async def create_review(course_id: str, review_data: ReviewCreate, current_user: dict = Depends(get_current_user)):
    enrollment = await db.enrollments.find_one({
        "student_id": current_user['user_id'],
        "course_id": course_id
    })
    
    if not enrollment:
        raise HTTPException(status_code=403, detail="Must be enrolled to review")
    
    user = await db.users.find_one({"id": current_user['user_id']}, {"_id": 0})
    
    existing_review = await db.reviews.find_one({
        "course_id": course_id,
        "user_id": current_user['user_id']
    })
    
    if existing_review:
        raise HTTPException(status_code=400, detail="Already reviewed this course")
    
    review = Review(
        course_id=course_id,
        user_id=current_user['user_id'],
        user_name=user['name'],
        rating=review_data.rating,
        comment=review_data.comment
    )
    
    review_dict = review.model_dump()
    review_dict['created_at'] = review_dict['created_at'].isoformat()
    
    await db.reviews.insert_one(review_dict)
    
    reviews = await db.reviews.find({"course_id": course_id}).to_list(1000)
    avg_rating = sum(r['rating'] for r in reviews) / len(reviews)
    
    await db.courses.update_one(
        {"id": course_id},
        {"$set": {"rating": round(avg_rating, 1), "reviews_count": len(reviews)}}
    )
    
    return review.model_dump()

@api_router.get("/courses/{course_id}/reviews")
async def get_reviews(course_id: str):
    reviews = await db.reviews.find({"course_id": course_id}, {"_id": 0}).to_list(1000)
    return reviews

# ===== DISCUSSION ROUTES =====

@api_router.post("/courses/{course_id}/discussions", dependencies=[Depends(get_current_user)])
async def create_discussion(course_id: str, discussion_data: DiscussionCreate, current_user: dict = Depends(get_current_user)):
    user = await db.users.find_one({"id": current_user['user_id']}, {"_id": 0})
    
    discussion = DiscussionThread(
        course_id=course_id,
        user_id=current_user['user_id'],
        user_name=user['name'],
        title=discussion_data.title,
        content=discussion_data.content
    )
    
    discussion_dict = discussion.model_dump()
    discussion_dict['created_at'] = discussion_dict['created_at'].isoformat()
    
    await db.discussions.insert_one(discussion_dict)
    
    return discussion.model_dump()

@api_router.get("/courses/{course_id}/discussions")
async def get_discussions(course_id: str):
    discussions = await db.discussions.find({"course_id": course_id}, {"_id": 0}).to_list(1000)
    return discussions

@api_router.post("/discussions/{discussion_id}/replies", dependencies=[Depends(get_current_user)])
async def add_reply(discussion_id: str, reply_data: ReplyCreate, current_user: dict = Depends(get_current_user)):
    user = await db.users.find_one({"id": current_user['user_id']}, {"_id": 0})
    
    reply = {
        "id": str(uuid.uuid4()),
        "user_id": current_user['user_id'],
        "user_name": user['name'],
        "content": reply_data.content,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.discussions.update_one(
        {"id": discussion_id},
        {"$push": {"replies": reply}}
    )
    
    return reply

# ===== CERTIFICATE ROUTES =====

@api_router.post("/courses/{course_id}/certificate", dependencies=[Depends(get_current_user)])
async def generate_certificate(course_id: str, current_user: dict = Depends(get_current_user)):
    enrollment = await db.enrollments.find_one({
        "student_id": current_user['user_id'],
        "course_id": course_id
    })
    
    if not enrollment or not enrollment.get('completed'):
        raise HTTPException(status_code=403, detail="Course must be completed to get certificate")
    
    existing_cert = await db.certificates.find_one({
        "user_id": current_user['user_id'],
        "course_id": course_id
    })
    
    if existing_cert:
        return {k: v for k, v in existing_cert.items() if k != '_id'}
    
    user = await db.users.find_one({"id": current_user['user_id']}, {"_id": 0})
    course = await db.courses.find_one({"id": course_id}, {"_id": 0})
    
    certificate = Certificate(
        user_id=current_user['user_id'],
        course_id=course_id,
        course_title=course['title'],
        user_name=user['name']
    )
    
    pdf_base64 = generate_certificate_pdf(
        user['name'],
        course['title'],
        certificate.issued_date.strftime("%B %d, %Y"),
        certificate.certificate_number
    )
    
    cert_dict = certificate.model_dump()
    cert_dict['issued_date'] = cert_dict['issued_date'].isoformat()
    cert_dict['pdf_data'] = pdf_base64
    
    await db.certificates.insert_one(cert_dict)
    
    return cert_dict

@api_router.get("/certificates/my", dependencies=[Depends(get_current_user)])
async def get_my_certificates(current_user: dict = Depends(get_current_user)):
    certificates = await db.certificates.find(
        {"user_id": current_user['user_id']},
        {"_id": 0}
    ).to_list(1000)
    return certificates

# ===== PAYMENT ROUTES =====

@api_router.post("/payments/checkout")
async def create_checkout_session(request: Request, course_id: str, current_user: dict = Depends(get_current_user)):
    course = await db.courses.find_one({"id": course_id}, {"_id": 0})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    
    if course['price'] <= 0:
        raise HTTPException(status_code=400, detail="This course is free")
    
    existing_enrollment = await db.enrollments.find_one({
        "student_id": current_user['user_id'],
        "course_id": course_id
    })
    
    if existing_enrollment:
        raise HTTPException(status_code=400, detail="Already enrolled")
    
    body = await request.json()
    origin_url = body.get('origin_url')
    
    if not origin_url:
        raise HTTPException(status_code=400, detail="origin_url is required")
    
    success_url = f"{origin_url}/payment-success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin_url}/courses/{course_id}"
    
    host_url = str(request.base_url)
    webhook_url = f"{host_url}api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    checkout_request = CheckoutSessionRequest(
        amount=float(course['price']),
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "course_id": course_id,
            "user_id": current_user['user_id'],
            "type": "course_purchase"
        }
    )
    
    session = await stripe_checkout.create_checkout_session(checkout_request)
    
    payment_transaction = PaymentTransaction(
        session_id=session.session_id,
        user_id=current_user['user_id'],
        course_id=course_id,
        amount=float(course['price']),
        currency="usd",
        payment_status="pending",
        metadata=checkout_request.metadata
    )
    
    transaction_dict = payment_transaction.model_dump()
    transaction_dict['created_at'] = transaction_dict['created_at'].isoformat()
    transaction_dict['updated_at'] = transaction_dict['updated_at'].isoformat()
    
    await db.payment_transactions.insert_one(transaction_dict)
    
    return {"url": session.url, "session_id": session.session_id}

@api_router.get("/payments/status/{session_id}")
async def check_payment_status(session_id: str, current_user: dict = Depends(get_current_user)):
    transaction = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    if transaction['payment_status'] == 'paid':
        return transaction
    
    host_url = os.environ.get('REACT_APP_BACKEND_URL', 'http://localhost:8001')
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    checkout_status = await stripe_checkout.get_checkout_status(session_id)
    
    if checkout_status.payment_status == 'paid' and transaction['payment_status'] != 'paid':
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {
                "payment_status": "paid",
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        enrollment = Enrollment(
            student_id=transaction['user_id'],
            course_id=transaction['course_id']
        )
        
        enrollment_dict = enrollment.model_dump()
        enrollment_dict['enrolled_at'] = enrollment_dict['enrolled_at'].isoformat()
        
        await db.enrollments.insert_one(enrollment_dict)
        
        await db.users.update_one(
            {"id": transaction['user_id']},
            {"$push": {"enrolled_courses": transaction['course_id']}}
        )
        
        await db.courses.update_one(
            {"id": transaction['course_id']},
            {"$inc": {"enrolled_count": 1}}
        )
        
        transaction['payment_status'] = 'paid'
    
    return transaction

@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    signature = request.headers.get("Stripe-Signature")
    
    host_url = str(request.base_url)
    webhook_url = f"{host_url}api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    try:
        webhook_response = await stripe_checkout.handle_webhook(body, signature)
        return {"status": "success"}
    except Exception as e:
        logger.error(f"Webhook error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))

# ===== AI RECOMMENDATION ROUTES =====

@api_router.post("/ai/recommendations", dependencies=[Depends(get_current_user)])
async def get_ai_recommendations(request: Request, current_user: dict = Depends(get_current_user)):
    body = await request.json()
    interests = body.get('interests', '')
    level = body.get('level', 'beginner')
    
    user = await db.users.find_one({"id": current_user['user_id']}, {"_id": 0})
    enrollments = await db.enrollments.find({"student_id": current_user['user_id']}).to_list(1000)
    
    enrolled_courses = []
    for enrollment in enrollments:
        course = await db.courses.find_one({"id": enrollment['course_id']}, {"_id": 0})
        if course:
            enrolled_courses.append(course['title'])
    
    all_courses = await db.courses.find({"is_published": True}, {"_id": 0}).to_list(1000)
    
    course_list = "\n".join([f"- {c['title']} ({c['category']}, {c['level']})" for c in all_courses[:50]])
    
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"recommendations_{current_user['user_id']}",
        system_message="You are a course recommendation assistant. Analyze user preferences and suggest relevant courses."
    ).with_model("openai", "gpt-4o-mini")
    
    prompt = f"""User Profile:
- Name: {user['name']}
- Interests: {interests}
- Level: {level}
- Already enrolled in: {', '.join(enrolled_courses) if enrolled_courses else 'No courses yet'}

Available Courses:
{course_list}

Please recommend 5 courses that match this user's interests and level. Format as JSON array with course titles only.
Example: ["Course 1", "Course 2", "Course 3", "Course 4", "Course 5"]"""
    
    user_message = UserMessage(text=prompt)
    response = await chat.send_message(user_message)
    
    try:
        import json
        import re
        json_match = re.search(r'\[.*\]', response, re.DOTALL)
        if json_match:
            recommended_titles = json.loads(json_match.group())
        else:
            recommended_titles = []
        
        recommended_courses = []
        for title in recommended_titles:
            for course in all_courses:
                if title.lower() in course['title'].lower():
                    recommended_courses.append(course)
                    break
        
        return {"recommendations": recommended_courses[:5], "explanation": response}
    except Exception as e:
        logger.error(f"AI recommendation error: {str(e)}")
        return {"recommendations": all_courses[:5], "explanation": "Showing popular courses"}

# ===== INSTRUCTOR ANALYTICS =====

@api_router.get("/instructor/analytics", dependencies=[Depends(get_current_user)])
async def get_instructor_analytics(current_user: dict = Depends(get_current_user)):
    if current_user['role'] not in ['instructor', 'admin']:
        raise HTTPException(status_code=403, detail="Only instructors can view analytics")
    
    courses = await db.courses.find(
        {"instructor_id": current_user['user_id']},
        {"_id": 0}
    ).to_list(1000)
    
    total_students = sum(c.get('enrolled_count', 0) for c in courses)
    total_revenue = 0
    
    for course in courses:
        payments = await db.payment_transactions.find({
            "course_id": course['id'],
            "payment_status": "paid"
        }).to_list(1000)
        total_revenue += sum(p.get('amount', 0) for p in payments)
    
    avg_rating = sum(c.get('rating', 0) for c in courses) / len(courses) if courses else 0
    
    return {
        "total_courses": len(courses),
        "total_students": total_students,
        "total_revenue": total_revenue,
        "average_rating": round(avg_rating, 1),
        "courses": courses
    }

# ===== ADMIN ROUTES =====

@api_router.get("/admin/stats", dependencies=[Depends(get_current_user)])
async def get_admin_stats(current_user: dict = Depends(get_current_user)):
    if current_user['role'] != 'admin':
        raise HTTPException(status_code=403, detail="Admin only")
    
    total_users = await db.users.count_documents({})
    total_courses = await db.courses.count_documents({})
    total_enrollments = await db.enrollments.count_documents({})
    
    payments = await db.payment_transactions.find({"payment_status": "paid"}).to_list(1000)
    total_revenue = sum(p.get('amount', 0) for p in payments)
    
    return {
        "total_users": total_users,
        "total_courses": total_courses,
        "total_enrollments": total_enrollments,
        "total_revenue": total_revenue
    }

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
