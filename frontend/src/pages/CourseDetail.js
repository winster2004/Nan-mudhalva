import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { toast } from 'sonner';
import { BookOpen, Star, Users, Clock, PlayCircle, MessageSquare, Award } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const CourseDetail = ({ user, token, logout }) => {
  const { courseId } = useParams();
  const [course, setCourse] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [discussions, setDiscussions] = useState([]);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [discussionTitle, setDiscussionTitle] = useState('');
  const [discussionContent, setDiscussionContent] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchCourse();
    fetchReviews();
    fetchDiscussions();
    if (user && token) {
      checkEnrollment();
    }
  }, [courseId, user]);

  const fetchCourse = async () => {
    try {
      const response = await fetch(`${API_URL}/api/courses/${courseId}`);
      if (response.ok) {
        const data = await response.json();
        setCourse(data);
      }
    } catch (error) {
      console.error('Failed to fetch course', error);
    }
  };

  const fetchReviews = async () => {
    try {
      const response = await fetch(`${API_URL}/api/courses/${courseId}/reviews`);
      if (response.ok) {
        const data = await response.json();
        setReviews(data);
      }
    } catch (error) {
      console.error('Failed to fetch reviews', error);
    }
  };

  const fetchDiscussions = async () => {
    try {
      const response = await fetch(`${API_URL}/api/courses/${courseId}/discussions`);
      if (response.ok) {
        const data = await response.json();
        setDiscussions(data);
      }
    } catch (error) {
      console.error('Failed to fetch discussions', error);
    }
  };

  const checkEnrollment = async () => {
    try {
      const response = await fetch(`${API_URL}/api/enrollments/${courseId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setIsEnrolled(response.ok);
    } catch (error) {
      setIsEnrolled(false);
    }
  };

  const handleEnroll = async () => {
    if (!user) {
      toast.error('Please login to enroll');
      navigate('/');
      return;
    }

    if (course.price > 0) {
      // Redirect to payment
      initiatePayment();
      return;
    }

    setEnrolling(true);
    try {
      const response = await fetch(`${API_URL}/api/courses/${courseId}/enroll`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        toast.success('Enrolled successfully!');
        setIsEnrolled(true);
        navigate(`/learn/${courseId}`);
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Enrollment failed');
      }
    } catch (error) {
      toast.error('Enrollment failed');
    }
    setEnrolling(false);
  };

  const initiatePayment = async () => {
    try {
      const originUrl = window.location.origin;
      const response = await fetch(`${API_URL}/api/payments/checkout?course_id=${courseId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ origin_url: originUrl })
      });

      if (response.ok) {
        const data = await response.json();
        window.location.href = data.url;
      } else {
        toast.error('Failed to initiate payment');
      }
    } catch (error) {
      toast.error('Payment initiation failed');
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!user || !token) {
      toast.error('Please login to submit a review');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/courses/${courseId}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ rating, comment })
      });

      if (response.ok) {
        toast.success('Review submitted!');
        setRating(5);
        setComment('');
        fetchReviews();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Review submission failed');
      }
    } catch (error) {
      toast.error('Review submission failed');
    }
  };

  const handleDiscussionSubmit = async (e) => {
    e.preventDefault();
    if (!user || !token) {
      toast.error('Please login to start a discussion');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/courses/${courseId}/discussions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ title: discussionTitle, content: discussionContent })
      });

      if (response.ok) {
        toast.success('Discussion started!');
        setDiscussionTitle('');
        setDiscussionContent('');
        fetchDiscussions();
      } else {
        toast.error('Failed to start discussion');
      }
    } catch (error) {
      toast.error('Discussion creation failed');
    }
  };

  if (!course) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50" data-testid="course-detail-page">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 glass-effect border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2 cursor-pointer" onClick={() => navigate('/')}>
            <BookOpen className="w-8 h-8 text-indigo-600" />
            <span className="text-2xl font-bold text-indigo-600">LearnHub</span>
          </div>
          <div className="flex items-center space-x-4">
            <Button data-testid="back-to-dashboard-btn" variant="ghost" onClick={() => navigate('/dashboard')}>Back</Button>
            {user && <Button data-testid="logout-course-detail-btn" variant="outline" onClick={logout}>Logout</Button>}
          </div>
        </div>
      </nav>

      <div className="pt-24 pb-16 px-4">
        <div className="max-w-7xl mx-auto">
          {/* Course Header */}
          <div className="mb-12">
            <div className="grid md:grid-cols-2 gap-8">
              <div>
                <Badge className="mb-4">{course.category}</Badge>
                <h1 className="text-4xl font-bold mb-4">{course.title}</h1>
                <p className="text-lg text-gray-600 mb-6">{course.description}</p>
                <div className="flex items-center space-x-6 mb-6">
                  <div className="flex items-center">
                    <Star className="w-5 h-5 fill-yellow-400 text-yellow-400 mr-1" />
                    <span className="font-semibold">{course.rating || 0}</span>
                  </div>
                  <div className="flex items-center">
                    <Users className="w-5 h-5 mr-1" />
                    <span>{course.enrolled_count || 0} students</span>
                  </div>
                  <div className="flex items-center">
                    <Clock className="w-5 h-5 mr-1" />
                    <span>{course.total_duration || 0} mins</span>
                  </div>
                </div>
                <div className="mb-6">
                  <p className="text-gray-600">Instructor: <span className="font-semibold">{course.instructor_name}</span></p>
                  <p className="text-gray-600">Level: <span className="font-semibold capitalize">{course.level}</span></p>
                </div>
                {isEnrolled ? (
                  <Button data-testid="continue-learning-btn" size="lg" onClick={() => navigate(`/learn/${courseId}`)} className="bg-green-600 hover:bg-green-700">
                    <PlayCircle className="mr-2" /> Continue Learning
                  </Button>
                ) : (
                  <Button data-testid="enroll-now-btn" size="lg" onClick={handleEnroll} disabled={enrolling} className="bg-indigo-600 hover:bg-indigo-700">
                    {enrolling ? 'Enrolling...' : course.price > 0 ? `Enroll Now - $${course.price}` : 'Enroll for Free'}
                  </Button>
                )}
              </div>
              <div className="relative">
                <div className="aspect-video rounded-2xl overflow-hidden bg-gradient-to-br from-indigo-400 to-purple-500 shadow-2xl">
                  {course.thumbnail ? (
                    <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white text-6xl font-bold">
                      {course.title.charAt(0)}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Course Content Tabs */}
          <Tabs defaultValue="curriculum" className="mb-12">
            <TabsList>
              <TabsTrigger data-testid="curriculum-tab" value="curriculum">Curriculum</TabsTrigger>
              <TabsTrigger data-testid="reviews-tab" value="reviews">Reviews ({reviews.length})</TabsTrigger>
              <TabsTrigger data-testid="discussions-tab" value="discussions">Discussions ({discussions.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="curriculum" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle>Course Content</CardTitle>
                  <CardDescription>{course.videos?.length || 0} video lessons, {course.quizzes?.length || 0} quizzes, {course.assignments?.length || 0} assignments</CardDescription>
                </CardHeader>
                <CardContent>
                  {course.videos && course.videos.length > 0 ? (
                    <div className="space-y-3">
                      {course.videos.map((video, idx) => (
                        <div key={video.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                          <div className="flex items-center space-x-3">
                            <PlayCircle className="w-5 h-5 text-indigo-600" />
                            <div>
                              <p className="font-medium">{video.title}</p>
                              <p className="text-sm text-gray-500">{video.duration} mins</p>
                            </div>
                          </div>
                          {isEnrolled && (
                            <Button data-testid={`watch-video-btn-${idx}`} size="sm" variant="ghost">Watch</Button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500">No content available yet</p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="reviews" className="mt-6">
              {isEnrolled && (
                <Card className="mb-6">
                  <CardHeader>
                    <CardTitle>Write a Review</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleReviewSubmit} className="space-y-4" data-testid="review-form">
                      <div>
                        <label className="block mb-2">Rating</label>
                        <select data-testid="rating-select" value={rating} onChange={(e) => setRating(Number(e.target.value))} className="border rounded-md px-3 py-2">
                          {[5,4,3,2,1].map(r => (
                            <option key={r} value={r}>{r} Stars</option>
                          ))}
                        </select>
                      </div>
                      <Textarea data-testid="review-comment" placeholder="Your review..." value={comment} onChange={(e) => setComment(e.target.value)} required />
                      <Button data-testid="submit-review-btn" type="submit">Submit Review</Button>
                    </form>
                  </CardContent>
                </Card>
              )}
              <div className="space-y-4">
                {reviews.map((review) => (
                  <Card key={review.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-lg">{review.user_name}</CardTitle>
                          <div className="flex items-center mt-1">
                            {[...Array(5)].map((_, i) => (
                              <Star key={i} className={`w-4 h-4 ${i < review.rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
                            ))}
                          </div>
                        </div>
                        <p className="text-sm text-gray-500">{new Date(review.created_at).toLocaleDateString()}</p>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-gray-700">{review.comment}</p>
                    </CardContent>
                  </Card>
                ))}
                {reviews.length === 0 && <p className="text-gray-500">No reviews yet</p>}
              </div>
            </TabsContent>

            <TabsContent value="discussions" className="mt-6">
              {user && (
                <Card className="mb-6">
                  <CardHeader>
                    <CardTitle>Start a Discussion</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleDiscussionSubmit} className="space-y-4" data-testid="discussion-form">
                      <Input data-testid="discussion-title" placeholder="Discussion title..." value={discussionTitle} onChange={(e) => setDiscussionTitle(e.target.value)} required />
                      <Textarea data-testid="discussion-content" placeholder="Your question or comment..." value={discussionContent} onChange={(e) => setDiscussionContent(e.target.value)} required />
                      <Button data-testid="submit-discussion-btn" type="submit">Post Discussion</Button>
                    </form>
                  </CardContent>
                </Card>
              )}
              <div className="space-y-4">
                {discussions.map((discussion) => (
                  <Card key={discussion.id}>
                    <CardHeader>
                      <CardTitle className="text-lg">{discussion.title}</CardTitle>
                      <CardDescription>Posted by {discussion.user_name} on {new Date(discussion.created_at).toLocaleDateString()}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-gray-700 mb-4">{discussion.content}</p>
                      {discussion.replies && discussion.replies.length > 0 && (
                        <div className="pl-6 border-l-2 space-y-3">
                          {discussion.replies.map((reply) => (
                            <div key={reply.id} className="bg-gray-50 p-3 rounded">
                              <p className="font-semibold text-sm">{reply.user_name}</p>
                              <p className="text-sm text-gray-700">{reply.content}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
                {discussions.length === 0 && <p className="text-gray-500">No discussions yet</p>}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

export default CourseDetail;
