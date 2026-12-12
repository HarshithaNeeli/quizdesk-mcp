import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { adminApi } from "./adminApi.js";

const fmtTime = (s) => (s == null ? "-" : `${Math.floor(s / 60)}m ${s % 60}s`);

export default function QuizResults({ onExpired }) {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("score");

  async function load() {
    try {
      setData(await adminApi(`quizzes/${id}/results`));
    } catch (e) {
      if (e.status === 401) return onExpired();
      setError(e.message);
    }
  }
  useEffect(() => { load(); }, [id]);

  const rows = useMemo(() => {
    if (!data) return [];
    let list = data.attempts.filter((a) => a.studentName.toLowerCase().includes(search.toLowerCase()));
    const sorters = {
      score: (a, b) => b.percentage - a.percentage,
      name: (a, b) => a.studentName.localeCompare(b.studentName),
      time: (a, b) => (a.timeTakenSeconds ?? 0) - (b.timeTakenSeconds ?? 0),
    };
    return [...list].sort(sorters[sort]);
  }, [data, search, sort]);

  async function removeAttempt(a) {
    if (!window.confirm(`Delete ${a.studentName}'s attempt? They will be able to retake the quiz.`)) return;
    try {
      await adminApi(`attempts/${a.id}`, { method: "DELETE" });
      load();
    } catch (e) { alert(e.message); }
  }

  if (error) return <div className="container"><p className="sq-error">{error}</p><Link to="/admin">Back</Link></div>;
  if (!data) return <div className="container"><div className="card">Loading…</div></div>;

  const stat = (label, value) => (
    <div className="card" style={{ flex: 1, minWidth: 130, textAlign: "center", marginBottom: 0 }}>
      <div className="muted">{label}</div>
      <div style={{ fontSize: 26, fontWeight: 800, color: "var(--primary)" }}>{value}</div>
    </div>
  );

  return (
    <>
      <header className="topbar">
        <div className="container wide">
          <Link to="/admin" className="brand">Quiz<span>Desk</span></Link>
          <div style={{ display: "flex", gap: 8 }}>
            <Link className="btn secondary" to={`/admin/quiz/${id}`}>Edit quiz</Link>
            <a className="btn" href={`/api/admin/quizzes/${id}/export.csv`}>Export CSV</a>
          </div>
        </div>
      </header>

      <main className="container wide">
        <h2 style={{ marginBottom: 12 }}>{data.title}: results</h2>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
          {stat("Attempts", data.stats.attempts)}
          {stat("Average", `${data.stats.average}%`)}
          {stat("Highest", `${data.stats.highest}%`)}
          {stat("Lowest", `${data.stats.lowest}%`)}
        </div>

        <div className="card">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            <input className="input" style={{ flex: 1, minWidth: 180 }} placeholder="Search by name"
              value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="input" style={{ width: 180 }} value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="score">Sort: highest score</option>
              <option value="name">Sort: name</option>
              <option value="time">Sort: fastest</option>
            </select>
            <button className="btn secondary" onClick={load}>Refresh</button>
          </div>

          {rows.length === 0 ? (
            <p className="muted">No attempts yet.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ textAlign: "left", borderBottom: "2px solid var(--border)" }}>
                    <th style={{ padding: 8 }}>Name</th><th>Roll no</th><th>Score</th><th>%</th><th>Time</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a) => (
                    <tr key={a.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: 8 }}>{a.studentName} {a.late && <span className="badge err">late</span>}</td>
                      <td>{a.rollNo || "-"}</td>
                      <td>{a.score} / {a.total}</td>
                      <td>{a.percentage}%</td>
                      <td>{fmtTime(a.timeTakenSeconds)}</td>
                      <td><button className="btn secondary" onClick={() => removeAttempt(a)}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <h3>Per-question accuracy</h3>
          <p className="muted">Lowest first, so you can see what to reteach.</p>
          {[...data.questionStats].sort((a, b) => a.accuracy - b.accuracy).map((q) => (
            <div key={q.number} style={{ marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <span>Q{q.number}. {q.text}</span>
                <b style={{ color: q.accuracy < 50 ? "var(--danger)" : "var(--success)" }}>{q.accuracy}%</b>
              </div>
              <div style={{ height: 6, background: "var(--border)", borderRadius: 999, overflow: "hidden" }}>
                <div style={{ width: `${q.accuracy}%`, height: "100%", background: q.accuracy < 50 ? "var(--danger)" : "var(--success)" }} />
              </div>
            </div>
          ))}
        </div>
      </main>
    </>
  );
}