import { useNavigate } from "react-router-dom";
import JoinQuiz from "../components/JoinQuiz.jsx";

const steps = [
  { n: "1", title: "Ask Claude", text: "Tell your own Claude: \"Make a 20-question quiz on photosynthesis for class 8.\"" },
  { n: "2", title: "QuizDesk hosts it", text: "Claude sends the questions to QuizDesk. You get a public link instantly." },
  { n: "3", title: "Students take it", text: "Scoring happens on our server. The answer key is never visible to students." },
  { n: "4", title: "Review and edit", text: "See every result, fix any question, and ask Claude what to reteach." },
];

export default function Home() {
  const navigate = useNavigate();

  // Always sign out first, so the teacher portal asks for username and password
  async function enterTeacherPortal() {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => {});
    navigate("/admin");
  }

  return (
    <>
      <header className="topbar">
        <div className="container">
          <div className="brand">Quiz<span>Desk</span></div>
          <button className="btn secondary" onClick={enterTeacherPortal}>Teacher login</button>
        </div>
      </header>

      <main className="container">
        <JoinQuiz />

        <section className="card" style={{ textAlign: "center", padding: "40px 24px" }}>
          <h1 style={{ fontSize: 32 }}>Claude writes it. QuizDesk runs it.</h1>
          <p className="muted">
            Turn a Claude chat into a live, auto-scored quiz with a public link and a results dashboard.
          </p>
          <button className="btn" onClick={enterTeacherPortal}>Teacher dashboard</button>
        </section>

        {steps.map((s) => (
          <section className="card" key={s.n} style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
            <div
              style={{
                minWidth: 36, height: 36, borderRadius: "50%",
                background: "var(--primary-soft)", color: "var(--primary)",
                display: "grid", placeItems: "center", fontWeight: 700,
              }}
            >
              {s.n}
            </div>
            <div>
              <h3>{s.title}</h3>
              <p className="muted" style={{ margin: 0 }}>{s.text}</p>
            </div>
          </section>
        ))}
      </main>
    </>
  );
}