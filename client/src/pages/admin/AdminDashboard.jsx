import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { adminApi } from "./adminApi.js";

export default function AdminDashboard({ onLogout, onExpired }) {
  const [quizzes, setQuizzes] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  async function load() {
    try {
      const data = await adminApi("quizzes");
      setQuizzes(data.quizzes);
    } catch (e) {
      if (e.status === 401) return onExpired();
      setError(e.message);
    }
  }
  useEffect(() => { load(); }, []);

  async function togglePublish(q) {
    try {
      await adminApi(`quizzes/${q.id}`, {
        method: "PUT",
        body: JSON.stringify({ title: q.title, isPublished: !q.isPublished }),
      });
      load();
    } catch (e) { alert(e.message); }
  }

  async function remove(q) {
    if (!window.confirm(`Delete "${q.title}" and all its results? This cannot be undone.`)) return;
    try {
      await adminApi(`quizzes/${q.id}`, { method: "DELETE" });
      load();
    } catch (e) { alert(e.message); }
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(""), 1500);
    } catch { window.prompt("Copy this:", text); }
  }

  return (
    <>
      <header className="topbar">
        <div className="container wide">
          <div className="brand">Quiz<span>Desk</span> <span className="muted" style={{ fontWeight: 400, fontSize: 14 }}>Teacher</span></div>
          <button className="btn secondary" onClick={onLogout}>Log out</button>
        </div>
      </header>

      <main className="container wide">
        <div className="card">
          <h2>Your quizzes</h2>
          <p className="muted" style={{ margin: 0 }}>
            Ask Claude to create a quiz (it appears here), then open it to edit, publish and share the link.
          </p>
        </div>

        {error && <p className="sq-error">{error}</p>}
        {!quizzes && !error && <div className="card">Loading…</div>}
        {quizzes && quizzes.length === 0 && (
          <div className="card muted">No quizzes yet. Ask Claude: "Make a 10-question quiz on photosynthesis."</div>
        )}

        {quizzes && quizzes.map((q) => (
          <div className="card" key={q.id}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <h3 style={{ marginBottom: 4 }}>{q.title}</h3>
                <p className="muted" style={{ margin: 0 }}>
                  {q.subject ? `${q.subject} · ` : ""}{q.questionCount} questions · {q.attempts} attempts
                </p>
              </div>
              <span className={`badge ${q.isPublished ? "ok" : "err"}`} style={{ alignSelf: "flex-start" }}>
                {q.isPublished ? "Published" : "Draft"}
              </span>
            </div>
            <p className="muted" style={{ margin: "10px 0 0" }}>
              Code: <b style={{ color: "var(--text)" }}>{q.slug}</b>
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
              <Link className="btn" to={`/admin/quiz/${q.id}`}>Edit</Link>
              <Link className="btn secondary" to={`/admin/quiz/${q.id}/results`}>Results</Link>
              <button className="btn secondary" onClick={() => copy(q.studentLink)}>
                {copied === q.studentLink ? "Copied!" : "Copy link"}
              </button>
              <button className="btn secondary" onClick={() => togglePublish(q)}>
                {q.isPublished ? "Close quiz" : "Publish"}
              </button>
              <button className="btn danger" onClick={() => remove(q)}>Delete</button>
            </div>
          </div>
        ))}
      </main>
    </>
  );
}