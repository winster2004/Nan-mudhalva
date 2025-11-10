import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import './App.css';
import LandingPage from './pages/LandingPage';
import Dashboard from './pages/Dashboard';
import CourseDetail from './pages/CourseDetail';
import CoursePlayer from './pages/CoursePlayer';
import InstructorDashboard from './pages/InstructorDashboard';
import CreateCourse from './pages/CreateCourse';
import PaymentSuccess from './pages/PaymentSuccess';
import MyCourses from './pages/MyCourses';
import Certificates from './pages/Certificates';

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));

  useEffect(() => {
    if (token) {
      fetchUser();
    }
  }, [token]);

  const fetchUser = async () => {
    try {
      const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
      } else {
        logout();
      }
    } catch (error) {
      console.error('Failed to fetch user', error);
    }
  };

  const login = (newToken, userData) => {
    localStorage.setItem('token', newToken);
    setToken(newToken);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage user={user} login={login} logout={logout} />} />
        <Route path="/dashboard" element={user ? <Dashboard user={user} logout={logout} /> : <Navigate to="/" />} />
        <Route path="/courses/:courseId" element={<CourseDetail user={user} token={token} logout={logout} />} />
        <Route path="/learn/:courseId" element={user ? <CoursePlayer user={user} token={token} logout={logout} /> : <Navigate to="/" />} />
        <Route path="/instructor" element={user && (user.role === 'instructor' || user.role === 'admin') ? <InstructorDashboard user={user} token={token} logout={logout} /> : <Navigate to="/" />} />
        <Route path="/create-course" element={user && (user.role === 'instructor' || user.role === 'admin') ? <CreateCourse user={user} token={token} logout={logout} /> : <Navigate to="/" />} />
        <Route path="/my-courses" element={user ? <MyCourses user={user} token={token} logout={logout} /> : <Navigate to="/" />} />
        <Route path="/certificates" element={user ? <Certificates user={user} token={token} logout={logout} /> : <Navigate to="/" />} />
        <Route path="/payment-success" element={user ? <PaymentSuccess user={user} token={token} logout={logout} /> : <Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
