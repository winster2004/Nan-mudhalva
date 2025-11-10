import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Progress } from '../components/ui/progress';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { toast } from 'sonner';
import { BookOpen, CheckCircle, Award, PlayCircle, FileText } from 'lucide-react';
import ReactPlayer from 'react-player';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const CoursePlayer = ({ user, token, logout }) => {
  const { courseId } = useParams();
  const [course, setCourse] = useState(null);
  const [enrollment, setEnrollment] = useState(null);
  const [currentVideoIndex, setCurrentVideoIndex] = useState(0);
  const [completedVideos, setCompletedVideos] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    fetchCourse();
    fetchEnrollment();
  }, [courseId]);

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

  const fetchEnrollment = async () => {
    try {
      const response = await fetch(`${API_URL}/api/enrollments/${courseId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setEnrollment(data);
        setCompletedVideos(data.completed_videos || []);
      }
    } catch (error) {
      console.error('Failed to fetch enrollment', error);
    }
  };

  const markVideoComplete = async (videoId) => {
    if (completedVideos.includes(videoId)) return;

    const newCompleted = [...completedVideos, videoId];
    setCompletedVideos(newCompleted);

    const totalVideos = course?.videos?.length || 1;
    const progress = (newCompleted.length / totalVideos) * 100;
    const allCompleted = newCompleted.length === totalVideos;

    try {
      await fetch(`${API_URL}/api/enrollments/${courseId}/progress`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          completed_videos: newCompleted,
          overall_progress: progress,
          completed: allCompleted,
          ...(allCompleted && { completed_at: new Date().toISOString() })
        })
      });

      toast.success('Progress saved!');

      if (allCompleted) {
        toast.success('Course completed! 🎉');
      }
    } catch (error) {
      console.error('Failed to update progress', error);
    }
  };

  const generateCertificate = async () => {
    try {
      const response = await fetch(`${API_URL}/api/courses/${courseId}/certificate`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        toast.success('Certificate generated!');
        navigate('/certificates');
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to generate certificate');
      }
    } catch (error) {
      toast.error('Failed to generate certificate');
    }
  };

  if (!course || !enrollment) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="spinner"></div>
      </div>
    );
  }

  const currentVideo = course.videos?.[currentVideoIndex];
  const progress = enrollment.overall_progress || 0;
  const isCompleted = enrollment.completed;

  return (
    <div className="min-h-screen bg-gray-900 text-white" data-testid="course-player-page">
      {/* Top Bar */}
      <div className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button data-testid="back-to-course-btn" variant="ghost" onClick={() => navigate(`/courses/${courseId}`)} className="text-white hover:text-gray-300">
              ← Back
            </Button>
            <h1 className="text-xl font-bold">{course.title}</h1>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-sm">
              <span className="text-gray-400">Progress:</span> {Math.round(progress)}%
            </div>
            <Button data-testid="logout-player-btn" variant="outline" onClick={logout} className="text-white border-gray-600">Logout</Button>
          </div>
        </div>
      </div>

      <div className="flex h-[calc(100vh-73px)]">
        {/* Video Player */}
        <div className="flex-1 flex flex-col">
          {currentVideo ? (
            <>
              <div className="flex-1 bg-black flex items-center justify-center">
                <ReactPlayer
                  data-testid="video-player"
                  url={currentVideo.youtube_url}
                  controls
                  width="100%"
                  height="100%"
                  onEnded={() => markVideoComplete(currentVideo.id)}
                />
              </div>
              <div className="bg-gray-800 p-6">
                <div className="max-w-4xl">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h2 className="text-2xl font-bold mb-2">{currentVideo.title}</h2>
                      <p className="text-gray-400">Duration: {currentVideo.duration} minutes</p>
                    </div>
                    {!completedVideos.includes(currentVideo.id) && (
                      <Button data-testid="mark-complete-btn" onClick={() => markVideoComplete(currentVideo.id)} variant="outline" className="text-white border-green-600 hover:bg-green-600">
                        <CheckCircle className="mr-2" /> Mark Complete
                      </Button>
                    )}
                  </div>
                  <Tabs defaultValue="overview" className="mt-4">
                    <TabsList className="bg-gray-700">
                      <TabsTrigger data-testid="overview-tab" value="overview">Overview</TabsTrigger>
                      <TabsTrigger data-testid="notes-tab" value="notes">Notes</TabsTrigger>
                    </TabsList>
                    <TabsContent value="overview" className="text-gray-300">
                      <p>Learn and master the concepts covered in this video lesson.</p>
                    </TabsContent>
                    <TabsContent value="notes" className="text-gray-300">
                      <p>Take notes here to remember key points from this lesson.</p>
                    </TabsContent>
                  </Tabs>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-gray-400">No video content available</p>
            </div>
          )}
        </div>

        {/* Sidebar - Course Content */}
        <div className="w-96 bg-gray-800 border-l border-gray-700 overflow-y-auto">
          <div className="p-6">
            <div className="mb-6">
              <h3 className="text-lg font-bold mb-3">Course Progress</h3>
              <Progress value={progress} className="mb-2" />
              <p className="text-sm text-gray-400">{completedVideos.length} of {course.videos?.length || 0} lessons completed</p>
            </div>

            {isCompleted && (
              <Card className="mb-6 bg-gradient-to-r from-green-600 to-blue-600 border-none">
                <CardHeader>
                  <CardTitle className="flex items-center text-white">
                    <Award className="mr-2" />
                    Course Completed!
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Button data-testid="get-certificate-btn" onClick={generateCertificate} className="w-full bg-white text-green-600 hover:bg-gray-100">
                    Get Certificate
                  </Button>
                </CardContent>
              </Card>
            )}

            <h3 className="text-lg font-bold mb-4">Course Content</h3>
            <div className="space-y-2">
              {course.videos?.map((video, idx) => (
                <div
                  key={video.id}
                  data-testid={`video-item-${idx}`}
                  onClick={() => setCurrentVideoIndex(idx)}
                  className={`p-3 rounded cursor-pointer transition-colors ${
                    currentVideoIndex === idx
                      ? 'bg-indigo-600'
                      : 'bg-gray-700 hover:bg-gray-600'
                  }`}
                >
                  <div className="flex items-start">
                    <div className="mr-3 mt-1">
                      {completedVideos.includes(video.id) ? (
                        <CheckCircle className="w-5 h-5 text-green-400" />
                      ) : (
                        <PlayCircle className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm">{video.title}</p>
                      <p className="text-xs text-gray-400">{video.duration} min</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {course.quizzes?.length > 0 && (
              <div className="mt-6">
                <h3 className="text-lg font-bold mb-4">Quizzes</h3>
                <div className="space-y-2">
                  {course.quizzes.map((quiz) => (
                    <div key={quiz.id} className="p-3 bg-gray-700 rounded flex items-center justify-between">
                      <div className="flex items-center">
                        <FileText className="w-5 h-5 mr-3 text-yellow-400" />
                        <span className="text-sm">{quiz.title}</span>
                      </div>
                      <Badge variant="outline">Quiz</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {course.assignments?.length > 0 && (
              <div className="mt-6">
                <h3 className="text-lg font-bold mb-4">Assignments</h3>
                <div className="space-y-2">
                  {course.assignments.map((assignment) => (
                    <div key={assignment.id} className="p-3 bg-gray-700 rounded">
                      <div className="flex items-center mb-2">
                        <FileText className="w-5 h-5 mr-3 text-purple-400" />
                        <span className="text-sm font-medium">{assignment.title}</span>
                      </div>
                      <p className="text-xs text-gray-400">{assignment.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CoursePlayer;
