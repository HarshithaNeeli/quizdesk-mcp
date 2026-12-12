import { Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage.jsx';
//import StudentQuizPage from './pages/student/StudentQuizPage.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import StudentQuiz from "./pages/student/StudentQuiz.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/q/:slug" element={<StudentQuiz />} />
      <Route path="/admin" element={<AdminDashboard />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
