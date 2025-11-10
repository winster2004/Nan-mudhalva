import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { BookOpen, Plus, Users, DollarSign, Star, TrendingUp } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const InstructorDashboard = ({ user, token, logout }) => {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const response = await fetch(`${API_URL}/api/instructor/analytics`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setAnalytics(data);
      }
    } catch (error) {
      console.error('Failed to fetch analytics', error);
    }
    setLoading(false);
  };

  const deleteCourse = async (courseId) => {
    if (!window.confirm('Are you sure you want to delete this course?')) return;

    try {
      const response = await fetch(`${API_URL}/api/courses/${courseId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        toast.success('Course deleted');
        fetchAnalytics();
      } else {
        toast.error('Failed to delete course');
      }
    } catch (error) {
      toast.error('Failed to delete course');
    }
  };

  const togglePublish = async (courseId, isPublished) => {
    try {
      const response = await fetch(`${API_URL}/api/courses/${courseId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ is_published: !isPublished })
      });

      if (response.ok) {
        toast.success(isPublished ? 'Course unpublished' : 'Course published');
        fetchAnalytics();
      } else {
        toast.error('Failed to update course');
      }
    } catch (error) {
      toast.error('Failed to update course');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50" data-testid="instructor-dashboard-page">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 glass-effect border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2 cursor-pointer" onClick={() => navigate('/')}>
            <BookOpen className="w-8 h-8 text-indigo-600" />
            <span className="text-2xl font-bold text-indigo-600">LearnHub</span>
          </div>
          <div className="flex items-center space-x-4">
            <Button data-testid="dashboard-nav-btn" variant="ghost" onClick={() => navigate('/dashboard')}>Student View</Button>
            <Button data-testid="logout-btn" variant="outline" onClick={logout}>Logout</Button>
          </div>
        </div>
      </nav>

      <div className="pt-24 pb-16 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-4xl font-bold mb-2">Instructor Dashboard</h1>
              <p className="text-gray-600">Manage your courses and track performance</p>
            </div>
            <Button data-testid="create-course-btn" onClick={() => navigate('/create-course')} size="lg" className="bg-indigo-600 hover:bg-indigo-700">
              <Plus className="mr-2" /> Create Course
            </Button>
          </div>

          {loading ? (
            <div className="flex justify-center items-center h-64">
              <div className="spinner"></div>
            </div>
          ) : (
            <>
              {/* Analytics Cards */}
              <div className="grid md:grid-cols-4 gap-6 mb-12">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Courses</CardTitle>
                    <BookOpen className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{analytics?.total_courses || 0}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{analytics?.total_students || 0}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">${analytics?.total_revenue?.toFixed(2) || '0.00'}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Avg Rating</CardTitle>
                    <Star className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{analytics?.average_rating?.toFixed(1) || '0.0'}</div>
                  </CardContent>
                </Card>
              </div>

              {/* Courses List */}
              <div>
                <h2 className="text-2xl font-bold mb-6">Your Courses</h2>
                {analytics?.courses?.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-lg">
                    <BookOpen className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500 text-lg mb-4">You haven't created any courses yet</p>
                    <Button data-testid="create-first-course-btn" onClick={() => navigate('/create-course')}>Create Your First Course</Button>
                  </div>
                ) : (
                  <div className="space-y-4" data-testid="instructor-courses-list">
                    {analytics?.courses?.map((course) => (
                      <Card key={course.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                        <div className="flex">
                          <div className="w-64 h-48 bg-gradient-to-br from-indigo-400 to-purple-500 flex-shrink-0">
                            {course.thumbnail ? (
                              <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-white text-4xl font-bold">
                                {course.title.charAt(0)}
                              </div>
                            )}
                          </div>
                          <div className="flex-1 p-6">
                            <div className="flex items-start justify-between mb-4">
                              <div>
                                <div className="flex items-center space-x-2 mb-2">
                                  <h3 className="text-xl font-bold">{course.title}</h3>
                                  {course.is_published ? (
                                    <Badge className="bg-green-500">Published</Badge>
                                  ) : (
                                    <Badge variant="outline">Draft</Badge>
                                  )}
                                </div>
                                <p className="text-gray-600 line-clamp-2">{course.description}</p>
                              </div>
                            </div>
                            <div className="grid grid-cols-4 gap-4 mb-4">
                              <div>
                                <p className="text-sm text-gray-500">Students</p>
                                <p className="text-lg font-semibold">{course.enrolled_count || 0}</p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-500">Rating</p>
                                <p className="text-lg font-semibold">{course.rating || 0} ⭐</p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-500">Price</p>
                                <p className="text-lg font-semibold">${course.price}</p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-500">Reviews</p>
                                <p className="text-lg font-semibold">{course.reviews_count || 0}</p>
                              </div>
                            </div>
                            <div className="flex items-center space-x-3">
                              <Button data-testid={`view-course-btn-${course.id}`} size="sm" variant="outline" onClick={() => navigate(`/courses/${course.id}`)}>View</Button>
                              <Button data-testid={`edit-course-btn-${course.id}`} size="sm" variant="outline">Edit</Button>
                              <Button 
                                data-testid={`toggle-publish-btn-${course.id}`}
                                size="sm" 
                                variant={course.is_published ? 'outline' : 'default'}
                                onClick={() => togglePublish(course.id, course.is_published)}
                              >
                                {course.is_published ? 'Unpublish' : 'Publish'}
                              </Button>
                              <Button data-testid={`delete-course-btn-${course.id}`} size="sm" variant="destructive" onClick={() => deleteCourse(course.id)}>Delete</Button>
                            </div>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default InstructorDashboard;
