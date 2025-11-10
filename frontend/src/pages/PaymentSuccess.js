import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { CheckCircle, Loader } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const PaymentSuccess = ({ user, token, logout }) => {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState('checking');
  const [courseId, setCourseId] = useState(null);
  const navigate = useNavigate();
  const sessionId = searchParams.get('session_id');

  useEffect(() => {
    if (sessionId) {
      pollPaymentStatus();
    }
  }, [sessionId]);

  const pollPaymentStatus = async (attempts = 0) => {
    if (attempts >= 5) {
      setStatus('timeout');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/payments/status/${sessionId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        const data = await response.json();
        if (data.payment_status === 'paid') {
          setStatus('success');
          setCourseId(data.course_id);
          return;
        }
      }

      setTimeout(() => pollPaymentStatus(attempts + 1), 2000);
    } catch (error) {
      setTimeout(() => pollPaymentStatus(attempts + 1), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center px-4" data-testid="payment-success-page">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          {status === 'checking' && (
            <>
              <Loader className="w-16 h-16 text-indigo-600 mx-auto mb-4 animate-spin" />
              <CardTitle>Confirming Payment...</CardTitle>
              <CardDescription>Please wait while we verify your payment</CardDescription>
            </>
          )}
          {status === 'success' && (
            <>
              <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
              <CardTitle data-testid="payment-success-title">Payment Successful!</CardTitle>
              <CardDescription>You've been enrolled in the course</CardDescription>
            </>
          )}
          {status === 'timeout' && (
            <>
              <CardTitle>Payment Processing</CardTitle>
              <CardDescription>Your payment is being processed. Check your email for confirmation.</CardDescription>
            </>
          )}
        </CardHeader>
        <CardContent className="text-center space-y-4">
          {status === 'success' && courseId && (
            <>
              <Button data-testid="start-learning-btn" onClick={() => navigate(`/learn/${courseId}`)} className="w-full bg-green-600 hover:bg-green-700">
                Start Learning
              </Button>
              <Button data-testid="back-to-courses-btn" variant="outline" onClick={() => navigate('/my-courses')} className="w-full">
                My Courses
              </Button>
            </>
          )}
          {status === 'timeout' && (
            <Button data-testid="back-to-dashboard-timeout-btn" onClick={() => navigate('/dashboard')} className="w-full">
              Back to Dashboard
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PaymentSuccess;
