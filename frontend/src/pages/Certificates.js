import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { BookOpen, Download, Award, Calendar } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const Certificates = ({ user, token, logout }) => {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchCertificates();
  }, []);

  const fetchCertificates = async () => {
    try {
      const response = await fetch(`${API_URL}/api/certificates/my`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setCertificates(data);
      }
    } catch (error) {
      console.error('Failed to fetch certificates', error);
    }
    setLoading(false);
  };

  const downloadCertificate = (certificate) => {
    try {
      const link = document.createElement('a');
      link.href = `data:application/pdf;base64,${certificate.pdf_data}`;
      link.download = `certificate-${certificate.certificate_number}.pdf`;
      link.click();
      toast.success('Certificate downloaded!');
    } catch (error) {
      toast.error('Download failed');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50" data-testid="certificates-page">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 glass-effect border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2 cursor-pointer" onClick={() => navigate('/')}>
            <BookOpen className="w-8 h-8 text-indigo-600" />
            <span className="text-2xl font-bold text-indigo-600">LearnHub</span>
          </div>
          <div className="flex items-center space-x-4">
            <Button data-testid="dashboard-nav-btn" variant="ghost" onClick={() => navigate('/dashboard')}>Dashboard</Button>
            <Button data-testid="my-courses-nav-btn" variant="ghost" onClick={() => navigate('/my-courses')}>My Courses</Button>
            <Button data-testid="logout-btn" variant="outline" onClick={logout}>Logout</Button>
          </div>
        </div>
      </nav>

      <div className="pt-24 pb-16 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center mb-8">
            <Award className="w-10 h-10 text-yellow-500 mr-3" />
            <h1 className="text-4xl font-bold">My Certificates</h1>
          </div>

          {loading ? (
            <div className="flex justify-center items-center h-64">
              <div className="spinner"></div>
            </div>
          ) : certificates.length === 0 ? (
            <div className="text-center py-16">
              <Award className="w-24 h-24 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg mb-4">No certificates earned yet</p>
              <p className="text-gray-400 mb-6">Complete courses to earn certificates</p>
              <Button data-testid="browse-courses-btn" onClick={() => navigate('/dashboard')}>Browse Courses</Button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-8" data-testid="certificates-grid">
              {certificates.map((cert) => (
                <Card key={cert.id} className="certificate overflow-hidden">
                  <CardHeader className="bg-gradient-to-br from-indigo-500 to-purple-600 text-white">
                    <div className="flex items-center justify-between">
                      <Award className="w-12 h-12" />
                      <Badge className="bg-white text-indigo-600">#{cert.certificate_number}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <CardTitle className="mb-2">{cert.course_title}</CardTitle>
                    <CardDescription className="mb-4">
                      Awarded to <strong>{cert.user_name}</strong>
                    </CardDescription>
                    <div className="flex items-center text-sm text-gray-600 mb-6">
                      <Calendar className="w-4 h-4 mr-2" />
                      Issued on {new Date(cert.issued_date).toLocaleDateString()}
                    </div>
                    <Button 
                      data-testid={`download-certificate-btn-${cert.id}`}
                      onClick={() => downloadCertificate(cert)} 
                      className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download Certificate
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

export default Certificates;
