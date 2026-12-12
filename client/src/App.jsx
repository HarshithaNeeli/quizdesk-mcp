import { Routes, Route } from 'react-router-dom';
import HomePage from './pages/Home.jsx';
//import StudentQuizPage from './pages/student/StudentQuizPage.jsx';
//import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import StudentQuiz from "./pages/student/StudentQuiz.jsx";
import AdminApp from "./pages/admin/AdminApp.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/q/:slug" element={<StudentQuiz />} />
      <Route path="/admin/*" element={<AdminApp />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
