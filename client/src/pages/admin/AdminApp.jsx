import { useEffect, useState } from "react";
import { Routes, Route } from "react-router-dom";
import { adminApi } from "./adminApi.js";
import AdminLogin from "./AdminLogin.jsx";
import AdminDashboard from "./AdminDashboard.jsx";

export default function AdminApp() {
  const [state, setState] = useState("checking"); // checking | out | in

  useEffect(() => {
    adminApi("me")
      .then((d) => setState(d.loggedIn ? "in" : "out"))
      .catch(() => setState("out"));
  }, []);

  async function logout() {
    await adminApi("logout", { method: "POST" }).catch(() => {});
    setState("out");
  }

  if (state === "checking") return <div className="container"><div className="card">Loading…</div></div>;
  if (state === "out") return <AdminLogin onLoggedIn={() => setState("in")} />;

  return (
    <Routes>
      <Route index element={<AdminDashboard onLogout={logout} onExpired={() => setState("out")} />} />
      {/* Editor and results routes are added in 8B */}
    </Routes>
  );
}