import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { toast } from 'sonner';
import { BookOpen, Plus, X } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const CreateCourse = ({ user, token, logout }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('0');
  const [category, setCategory] = useState('');
  const [level, setLevel] = useState('beginner');
  const [thumbnail, setThumbnail] = useState('');
  const [videos, setVideos] = useState([]);
  const [newVideo, setNewVideo] = useState({ title: '', youtube_url: '', duration: '' });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const addVideo = () => {
    if (!newVideo.title || !newVideo.youtube_url || !newVideo.duration) {
      toast.error('Please fill all video fields');
      return;
    }

    setVideos([...videos, { ...newVideo, order: videos.length }]);
    setNewVideo({ title: '', youtube_url: '', duration: '' });
    toast.success('Video added');
  };

  const removeVideo = (index) => {
    setVideos(videos.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Create course
      const courseResponse = await fetch(`${API_URL}/api/courses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title,
          description,
          price: parseFloat(price),
          category,
          level,
          thumbnail
        })
      });

      if (!courseResponse.ok) {
        throw new Error('Failed to create course');
      }

      const course = await courseResponse.json();

      // Update course with videos
      if (videos.length > 0) {
        const totalDuration = videos.reduce((sum, v) => sum + parseInt(v.duration), 0);
        
        await fetch(`${API_URL}/api/courses/${course.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            videos: videos,
            total_duration: totalDuration
          })
        });
      }

      toast.success('Course created successfully!');
      navigate('/instructor');
    } catch (error) {
      toast.error('Failed to create course');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50" data-testid="create-course-page">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 glass-effect border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2 cursor-pointer" onClick={() => navigate('/')}>
            <BookOpen className="w-8 h-8 text-indigo-600" />
            <span className="text-2xl font-bold text-indigo-600">LearnHub</span>
          </div>
          <div className="flex items-center space-x-4">
            <Button data-testid="back-to-instructor-btn" variant="ghost" onClick={() => navigate('/instructor')}>Back</Button>
            <Button data-testid="logout-btn" variant="outline" onClick={logout}>Logout</Button>
          </div>
        </div>
      </nav>

      <div className="pt-24 pb-16 px-4">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl font-bold mb-8">Create New Course</h1>

          <form onSubmit={handleSubmit} className="space-y-6" data-testid="create-course-form">
            {/* Basic Info */}
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
                <CardDescription>Provide the essential details about your course</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="title">Course Title</Label>
                  <Input data-testid="course-title" id="title" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g., Complete Web Development Bootcamp" />
                </div>
                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea data-testid="course-description" id="description" value={description} onChange={(e) => setDescription(e.target.value)} required placeholder="Describe what students will learn..." rows={4} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="category">Category</Label>
                    <Input data-testid="course-category" id="category" value={category} onChange={(e) => setCategory(e.target.value)} required placeholder="e.g., Web Development" />
                  </div>
                  <div>
                    <Label htmlFor="level">Level</Label>
                    <Select value={level} onValueChange={setLevel}>
                      <SelectTrigger data-testid="course-level" id="level">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="beginner">Beginner</SelectItem>
                        <SelectItem value="intermediate">Intermediate</SelectItem>
                        <SelectItem value="advanced">Advanced</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="price">Price (USD)</Label>
                    <Input data-testid="course-price" id="price" type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required placeholder="0.00" />
                  </div>
                  <div>
                    <Label htmlFor="thumbnail">Thumbnail URL (optional)</Label>
                    <Input data-testid="course-thumbnail" id="thumbnail" value={thumbnail} onChange={(e) => setThumbnail(e.target.value)} placeholder="https://..." />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Video Lessons */}
            <Card>
              <CardHeader>
                <CardTitle>Video Lessons</CardTitle>
                <CardDescription>Add YouTube video lessons for your course</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="video-title">Video Title</Label>
                    <Input data-testid="video-title" id="video-title" value={newVideo.title} onChange={(e) => setNewVideo({ ...newVideo, title: e.target.value })} placeholder="Lesson title" />
                  </div>
                  <div>
                    <Label htmlFor="video-url">YouTube URL</Label>
                    <Input data-testid="video-url" id="video-url" value={newVideo.youtube_url} onChange={(e) => setNewVideo({ ...newVideo, youtube_url: e.target.value })} placeholder="https://youtube.com/watch?v=..." />
                  </div>
                  <div>
                    <Label htmlFor="video-duration">Duration (minutes)</Label>
                    <Input data-testid="video-duration" id="video-duration" type="number" value={newVideo.duration} onChange={(e) => setNewVideo({ ...newVideo, duration: e.target.value })} placeholder="30" />
                  </div>
                  <Button data-testid="add-video-btn" type="button" onClick={addVideo} variant="outline" className="w-full">
                    <Plus className="mr-2" /> Add Video
                  </Button>
                </div>

                {videos.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <h4 className="font-semibold">Added Videos ({videos.length})</h4>
                    {videos.map((video, idx) => (
                      <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                        <div>
                          <p className="font-medium">{video.title}</p>
                          <p className="text-sm text-gray-500">{video.duration} minutes</p>
                        </div>
                        <Button data-testid={`remove-video-btn-${idx}`} type="button" size="sm" variant="ghost" onClick={() => removeVideo(idx)}>
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Submit */}
            <div className="flex justify-end space-x-4">
              <Button data-testid="cancel-create-btn" type="button" variant="outline" onClick={() => navigate('/instructor')}>Cancel</Button>
              <Button data-testid="create-course-submit-btn" type="submit" disabled={loading} className="bg-indigo-600 hover:bg-indigo-700">
                {loading ? 'Creating...' : 'Create Course'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default CreateCourse;
