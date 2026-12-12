import { useEffect, useState } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";
import { adminApi } from "./adminApi.js";
import AdminLogin from "./AdminLogin.jsx";
import AdminDashboard from "./AdminDashboard.jsx";
import QuizEditor from "./QuizEditor.jsx";
import QuizResults from "./QuizResults.jsx";

export default function AdminApp() {
  const [state, setState] = useState("checking"); // checking | out | in
  const navigate = useNavigate();

  useEffect(() => {
    adminApi("me")
      .then((d) => setState(d.loggedIn ? "in" : "out"))
      .catch(() => setState("out"));
  }, []);

  // Logout goes back to the home screen, not the login form
  async function logout() {
    await adminApi("logout", { method: "POST" }).catch(() => {});
    setState("out");
    navigate("/");
  }

  if (state === "checking") return <div className="container"><div className="card">Loading…</div></div>;
  if (state === "out") return <AdminLogin onLoggedIn={() => setState("in")} />;

  return (
    <Routes>
      <Route index element={<AdminDashboard onLogout={logout} onExpired={() => setState("out")} />} />
      <Route path="quiz/:id" element={<QuizEditor onExpired={() => setState("out")} />} />
      <Route path="quiz/:id/results" element={<QuizResults onExpired={() => setState("out")} />} />
    </Routes>
  );
}