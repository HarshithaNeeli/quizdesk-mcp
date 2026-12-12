import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { adminApi } from "./adminApi.js";

const blankQuestion = () => ({ text: "", options: ["", ""], correctIndex: 0, explanation: "", marks: 1 });

export default function QuizEditor({ onExpired }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    adminApi(`quizzes/${id}`)
      .then((d) => setQuiz({ ...d.quiz, studentLink: d.studentLink }))
      .catch((e) => (e.status === 401 ? onExpired() : setError(e.message)));
  }, [id]);

  function change(patch) {
    setQuiz((q) => ({ ...q, ...patch }));
    setDirty(true);
    setSaved(false);
  }
  function changeQuestion(i, patch) {
    change({ questions: quiz.questions.map((q, idx) => (idx === i ? { ...q, ...patch } : q)) });
  }
  function changeOption(qi, oi, value) {
    const q = quiz.questions[qi];
    changeQuestion(qi, { options: q.options.map((o, idx) => (idx === oi ? value : o)) });
  }
  function addOption(qi) {
    const q = quiz.questions[qi];
    if (q.options.length >= 6) return;
    changeQuestion(qi, { options: [...q.options, ""] });
  }
  function removeOption(qi, oi) {
    const q = quiz.questions[qi];
    if (q.options.length <= 2) return;
    const options = q.options.filter((_, idx) => idx !== oi);
    let correctIndex = q.correctIndex;
    if (oi === correctIndex) correctIndex = 0;
    else if (oi < correctIndex) correctIndex -= 1;
    changeQuestion(qi, { options, correctIndex });
  }
  function addQuestion() {
    change({ questions: [...quiz.questions, blankQuestion()] });
  }
  function removeQuestion(i) {
    if (!window.confirm(`Delete question ${i + 1}?`)) return;
    change({ questions: quiz.questions.filter((_, idx) => idx !== i) });
  }
  function move(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= quiz.questions.length) return;
    const qs = [...quiz.questions];
    [qs[i], qs[j]] = [qs[j], qs[i]];
    change({ questions: qs });
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const body = {
        title: quiz.title,
        subject: quiz.subject || "",
        description: quiz.description || "",
        durationMinutes: quiz.durationMinutes || null,
        shuffleQuestions: !!quiz.shuffleQuestions,
        shuffleOptions: !!quiz.shuffleOptions,
        isPublished: !!quiz.isPublished,
        allowRetake: !!quiz.allowRetake,
        requireRollNo: !!quiz.requireRollNo,
        showAnswers: !!quiz.showAnswers,
        questions: quiz.questions.map((q) => ({
          _id: q._id,
          text: q.text,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation || "",
          marks: Number(q.marks) || 1,
        })),
      };
      const d = await adminApi(`quizzes/${id}`, { method: "PUT", body: JSON.stringify(body) });
      setQuiz({ ...d.quiz, studentLink: quiz.studentLink });
      setDirty(false);
      setSaved(true);
    } catch (e) {
      if (e.status === 401) return onExpired();
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  if (error && !quiz) return <div className="container"><p className="sq-error">{error}</p><Link to="/admin">Back</Link></div>;
  if (!quiz) return <div className="container"><div className="card">Loading…</div></div>;

  const toggle = (key, label) => (
    <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
      <input type="checkbox" checked={!!quiz[key]} onChange={(e) => change({ [key]: e.target.checked })} />
      {label}
    </label>
  );

  return (
    <>
      <header className="topbar">
        <div className="container wide">
          <Link to="/admin" className="brand">Quiz<span>Desk</span></Link>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {saved && <span className="badge ok">Saved ✓</span>}
            {dirty && !saved && <span className="badge err">Unsaved changes</span>}
            <Link className="btn secondary" to={`/admin/quiz/${id}/results`}>Results</Link>
            <button className="btn" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
          </div>
        </div>
      </header>

      <main className="container wide">
        {error && <p className="sq-error">{error}</p>}

        <div className="card">
          <h2>Quiz settings</h2>
          <label style={{ fontWeight: 600 }}>Title</label>
          <input className="input" value={quiz.title} onChange={(e) => change({ title: e.target.value })} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
            <div>
              <label style={{ fontWeight: 600 }}>Subject</label>
              <input className="input" value={quiz.subject || ""} onChange={(e) => change({ subject: e.target.value })} />
            </div>
            <div>
              <label style={{ fontWeight: 600 }}>Time limit (minutes, empty = none)</label>
              <input className="input" type="number" min="1" max="600" value={quiz.durationMinutes ?? ""}
                onChange={(e) => change({ durationMinutes: e.target.value ? Number(e.target.value) : null })} />
            </div>
          </div>
          <label style={{ fontWeight: 600, display: "block", marginTop: 12 }}>Description for students</label>
          <textarea className="input" rows={2} value={quiz.description || ""} onChange={(e) => change({ description: e.target.value })} />
          <div style={{ marginTop: 14 }}>
            {toggle("isPublished", "Published (open for students)")}
            {toggle("shuffleQuestions", "Shuffle question order")}
            {toggle("shuffleOptions", "Shuffle option order")}
            {toggle("allowRetake", "Allow retakes")}
            {toggle("requireRollNo", "Require roll number")}
            {toggle("showAnswers", "Show correct answers after submit")}
          </div>
          <p className="muted" style={{ margin: "12px 0 0" }}>
            Code: <b style={{ color: "var(--text)" }}>{quiz.slug}</b> · Link: {quiz.studentLink}
          </p>
        </div>

        <h2 style={{ margin: "20px 0 8px" }}>Questions ({quiz.questions.length})</h2>

        {quiz.questions.map((q, qi) => (
          <div className="card" key={q._id || qi}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <b style={{ color: "var(--primary)" }}>Question {qi + 1}</b>
              <div style={{ display: "flex", gap: 6 }}>
                <button className="btn secondary" onClick={() => move(qi, -1)} disabled={qi === 0}>↑</button>
                <button className="btn secondary" onClick={() => move(qi, 1)} disabled={qi === quiz.questions.length - 1}>↓</button>
                <button className="btn danger" onClick={() => removeQuestion(qi)}>Delete</button>
              </div>
            </div>
            <textarea className="input" rows={2} placeholder="Question text" value={q.text}
              onChange={(e) => changeQuestion(qi, { text: e.target.value })} />

            <p className="muted" style={{ margin: "12px 0 6px" }}>Options (select the correct one)</p>
            {q.options.map((o, oi) => (
              <div key={oi} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                <input type="radio" name={`correct-${qi}`} checked={q.correctIndex === oi}
                  onChange={() => changeQuestion(qi, { correctIndex: oi })} style={{ accentColor: "var(--primary)" }} />
                <input className="input" value={o} placeholder={`Option ${oi + 1}`}
                  onChange={(e) => changeOption(qi, oi, e.target.value)} />
                <button className="btn secondary" onClick={() => removeOption(qi, oi)} disabled={q.options.length <= 2}>✕</button>
              </div>
            ))}
            <button className="btn secondary" onClick={() => addOption(qi)} disabled={q.options.length >= 6}>+ Add option</button>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 100px", gap: 12, marginTop: 12 }}>
              <div>
                <label style={{ fontWeight: 600 }}>Explanation (optional)</label>
                <input className="input" value={q.explanation || ""} onChange={(e) => changeQuestion(qi, { explanation: e.target.value })} />
              </div>
              <div>
                <label style={{ fontWeight: 600 }}>Marks</label>
                <input className="input" type="number" min="0" value={q.marks ?? 1} onChange={(e) => changeQuestion(qi, { marks: e.target.value })} />
              </div>
            </div>
          </div>
        ))}

        <button className="btn secondary" onClick={addQuestion}>+ Add question</button>

        <div style={{ margin: "24px 0 48px", display: "flex", gap: 8 }}>
          <button className="btn" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
          <button className="btn secondary" onClick={() => (dirty && !window.confirm("Discard unsaved changes?") ? null : navigate("/admin"))}>Back</button>
        </div>
      </main>
    </>
  );
}