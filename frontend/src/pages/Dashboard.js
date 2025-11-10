import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { BookOpen, LogOut, Search, Star, Users, Clock, TrendingUp, Sparkles } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const Dashboard = ({ user, logout }) => {
  const [courses, setCourses] = useState([]);
  const [filteredCourses, setFilteredCourses] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [level, setLevel] = useState('all');
  const [loading, setLoading] = useState(true);
  const [recommendations, setRecommendations] = useState([]);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchCourses();
  }, []);

  useEffect(() => {
    filterCourses();
  }, [courses, search, category, level]);

  const fetchCourses = async () => {
    try {
      const response = await fetch(`${API_URL}/api/courses`);
      if (response.ok) {
        const data = await response.json();
        setCourses(data);
      }
    } catch (error) {
      console.error('Failed to fetch courses', error);
    }
    setLoading(false);
  };

  const filterCourses = () => {
    let filtered = courses;

    if (search) {
      filtered = filtered.filter(c => 
        c.title.toLowerCase().includes(search.toLowerCase()) ||
        c.description.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (category !== 'all') {
      filtered = filtered.filter(c => c.category === category);
    }

    if (level !== 'all') {
      filtered = filtered.filter(c => c.level === level);
    }

    setFilteredCourses(filtered);
  };

  const getAIRecommendations = async () => {
    setShowRecommendations(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/ai/recommendations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          interests: 'web development, data science, design',
          level: 'intermediate'
        })
      });

      if (response.ok) {
        const data = await response.json();
        setRecommendations(data.recommendations);
        toast.success('AI recommendations generated!');
      } else {
        toast.error('Failed to get recommendations');
      }
    } catch (error) {
      toast.error('Failed to get recommendations');
    }
  };

  const categories = [...new Set(courses.map(c => c.category))];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50" data-testid="dashboard-page">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 glass-effect border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2 cursor-pointer" onClick={() => navigate('/')}>
            <BookOpen className="w-8 h-8 text-indigo-600" />
            <span className="text-2xl font-bold text-indigo-600">LearnHub</span>
          </div>
          <div className="flex items-center space-x-4">
            <Button data-testid="my-courses-nav-btn" variant="ghost" onClick={() => navigate('/my-courses')}>My Courses</Button>
            <Button data-testid="certificates-nav-btn" variant="ghost" onClick={() => navigate('/certificates')}>Certificates</Button>
            {(user?.role === 'instructor' || user?.role === 'admin') && (
              <Button data-testid="instructor-dashboard-nav-btn" variant="ghost" onClick={() => navigate('/instructor')}>Instructor</Button>
            )}
            <Button data-testid="logout-dashboard-btn" variant="outline" onClick={logout}><LogOut className="w-4 h-4 mr-2" />Logout</Button>
          </div>
        </div>
      </nav>

      <div className="pt-24 pb-16 px-4">
        <div className="max-w-7xl mx-auto">
          {/* Welcome Section */}
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-2">Welcome back, {user?.name}! 👋</h1>
            <p className="text-gray-600">Discover new courses and continue your learning journey</p>
          </div>

          {/* AI Recommendations Button */}
          <div className="mb-8">
            <Button 
              data-testid="ai-recommendations-btn"
              onClick={getAIRecommendations}
              className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700"
            >
              <Sparkles className="mr-2" />
              Get AI-Powered Recommendations
            </Button>
          </div>

          {/* AI Recommendations Section */}
          {showRecommendations && recommendations.length > 0 && (
            <div className="mb-12" data-testid="ai-recommendations-section">
              <h2 className="text-2xl font-bold mb-6 flex items-center">
                <Sparkles className="mr-2 text-purple-600" />
                AI-Recommended for You
              </h2>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {recommendations.map((course) => (
                  <CourseCard key={course.id} course={course} navigate={navigate} />
                ))}
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="mb-8 flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <Input 
                data-testid="search-courses"
                placeholder="Search courses..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger data-testid="category-filter" className="w-full md:w-48">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map(cat => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger data-testid="level-filter" className="w-full md:w-48">
                <SelectValue placeholder="Level" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Levels</SelectItem>
                <SelectItem value="beginner">Beginner</SelectItem>
                <SelectItem value="intermediate">Intermediate</SelectItem>
                <SelectItem value="advanced">Advanced</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Courses Grid */}
          {loading ? (
            <div className="flex justify-center items-center h-64">
              <div className="spinner"></div>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="courses-grid">
              {filteredCourses.map((course) => (
                <CourseCard key={course.id} course={course} navigate={navigate} />
              ))}
            </div>
          )}

          {filteredCourses.length === 0 && !loading && (
            <div className="text-center py-16">
              <p className="text-gray-500 text-lg">No courses found</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const CourseCard = ({ course, navigate }) => {
  return (
    <Card 
      data-testid={`course-card-${course.id}`}
      className="course-card cursor-pointer overflow-hidden group"
      onClick={() => navigate(`/courses/${course.id}`)}
    >
      <div className="relative h-48 bg-gradient-to-br from-indigo-400 to-purple-500 overflow-hidden">
        {course.thumbnail ? (
          <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white text-4xl font-bold">
            {course.title.charAt(0)}
          </div>
        )}
        {course.price > 0 ? (
          <Badge className="absolute top-4 right-4 bg-green-500">${course.price}</Badge>
        ) : (
          <Badge className="absolute top-4 right-4 bg-blue-500">FREE</Badge>
        )}
      </div>
      <CardHeader>
        <CardTitle className="line-clamp-2">{course.title}</CardTitle>
        <CardDescription className="line-clamp-2">{course.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between text-sm text-gray-600 mb-3">
          <div className="flex items-center">
            <Users className="w-4 h-4 mr-1" />
            {course.enrolled_count || 0}
          </div>
          <div className="flex items-center">
            <Star className="w-4 h-4 mr-1 fill-yellow-400 text-yellow-400" />
            {course.rating || 0}
          </div>
          <Badge variant="outline">{course.level}</Badge>
        </div>
        <div className="flex items-center text-sm text-gray-500">
          <Clock className="w-4 h-4 mr-1" />
          {course.total_duration || 0} mins
        </div>
        <div className="mt-3 text-sm text-gray-600">
          By {course.instructor_name}
        </div>
      </CardContent>
    </Card>
  );
};

export default Dashboard;
