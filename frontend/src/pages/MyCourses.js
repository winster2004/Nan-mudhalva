import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Progress } from '../components/ui/progress';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { BookOpen, PlayCircle, Award, TrendingUp } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const MyCourses = ({ user, token, logout }) => {
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchEnrollments();
  }, []);

  const fetchEnrollments = async () => {
    try {
      const response = await fetch(`${API_URL}/api/enrollments/my`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setEnrollments(data);
      }
    } catch (error) {
      console.error('Failed to fetch enrollments', error);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50" data-testid="my-courses-page">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 glass-effect border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2 cursor-pointer" onClick={() => navigate('/')}>
            <BookOpen className="w-8 h-8 text-indigo-600" />
            <span className="text-2xl font-bold text-indigo-600">LearnHub</span>
          </div>
          <div className="flex items-center space-x-4">
            <Button data-testid="dashboard-nav-btn" variant="ghost" onClick={() => navigate('/dashboard')}>Dashboard</Button>
            <Button data-testid="certificates-nav-btn" variant="ghost" onClick={() => navigate('/certificates')}>Certificates</Button>
            <Button data-testid="logout-btn" variant="outline" onClick={logout}>Logout</Button>
          </div>
        </div>
      </nav>

      <div className="pt-24 pb-16 px-4">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-4xl font-bold mb-8">My Courses</h1>

          {loading ? (
            <div className="flex justify-center items-center h-64">
              <div className="spinner"></div>
            </div>
          ) : enrollments.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-gray-500 text-lg mb-4">You haven't enrolled in any courses yet</p>
              <Button data-testid="browse-courses-btn" onClick={() => navigate('/dashboard')}>Browse Courses</Button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="my-courses-grid">
              {enrollments.map((enrollment) => (
                <Card key={enrollment.id} className="course-card cursor-pointer" onClick={() => navigate(`/learn/${enrollment.course_id}`)}>
                  <div className="relative h-48 bg-gradient-to-br from-indigo-400 to-purple-500 overflow-hidden">
                    {enrollment.course?.thumbnail ? (
                      <img src={enrollment.course.thumbnail} alt={enrollment.course.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white text-4xl font-bold">
                        {enrollment.course?.title?.charAt(0)}
                      </div>
                    )}
                    {enrollment.completed && (
                      <Badge className="absolute top-4 right-4 bg-green-500">
                        <Award className="w-3 h-3 mr-1" /> Completed
                      </Badge>
                    )}
                  </div>
                  <CardHeader>
                    <CardTitle className="line-clamp-2">{enrollment.course?.title}</CardTitle>
                    <CardDescription>Progress: {Math.round(enrollment.overall_progress || 0)}%</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Progress value={enrollment.overall_progress || 0} className="mb-4" />
                    <Button data-testid={`continue-learning-btn-${enrollment.id}`} className="w-full" size="sm">
                      <PlayCircle className="w-4 h-4 mr-2" />
                      {enrollment.completed ? 'Review Course' : 'Continue Learning'}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MyCourses;
