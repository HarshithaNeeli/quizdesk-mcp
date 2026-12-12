import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import "./student.css";

// Small helper: calls /api/quizzes/... and throws a readable error
async function api(path, options) {
  const res = await fetch(`/api/quizzes/${path}`, options);
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok) throw new Error(data?.error || "Something went wrong. Please try again.");
  return data;
}

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function StudentQuiz() {
  const { slug } = useParams();

  const [stage, setStage] = useState("loading"); // loading | intro | quiz | result | error
  const [info, setInfo] = useState(null);
  const [pageError, setPageError] = useState("");
  const [formError, setFormError] = useState("");
  const [name, setName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [starting, setStarting] = useState(false);

  const [session, setSession] = useState(null); // { attemptId, questions }
  const [answers, setAnswers] = useState({}); // questionId -> original option index
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  const answersRef = useRef({});
  const submittingRef = useRef(false);
  const endTimeRef = useRef(null);

  // Load public quiz info
  useEffect(() => {
    api(slug)
      .then((data) => { setInfo(data); setStage("intro"); })
      .catch((e) => { setPageError(e.message); setStage("error"); });
  }, [slug]);

  async function handleStart(e) {
    e.preventDefault();
    setFormError("");
    setStarting(true);
    try {
      const data = await api(`${slug}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentName: name, rollNo }),
      });
      setSession({ attemptId: data.attemptId, questions: data.questions });
      if (data.secondsLeft !== null) endTimeRef.current = Date.now() + data.secondsLeft * 1000;
      setSecondsLeft(data.secondsLeft);
      setStage("quiz");
    } catch (err) {
      setFormError(err.message);
    } finally {
      setStarting(false);
    }
  }

  function choose(questionId, optionIndex) {
    answersRef.current = { ...answersRef.current, [questionId]: optionIndex };
    setAnswers(answersRef.current);
  }

  const submit = useCallback(async () => {
    if (submittingRef.current || !session) return;
    submittingRef.current = true;
    setSubmitting(true);
    setFormError("");
    try {
      const data = await api(`${slug}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId: session.attemptId,
          answers: session.questions.map((q) => ({
            questionId: q.id,
            selectedIndex: answersRef.current[q.id] ?? null,
          })),
        }),
      });
      setResult(data);
      setStage("result");
      window.scrollTo(0, 0);
    } catch (err) {
      setFormError(err.message);
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [slug, session]);

  // Keep the latest submit function available to the timer
  const submitRef = useRef(submit);
  useEffect(() => { submitRef.current = submit; }, [submit]);

  // Cosmetic countdown; auto-submits at zero. The server is the real judge of time.
  useEffect(() => {
    if (stage !== "quiz" || !endTimeRef.current) return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((endTimeRef.current - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) {
        clearInterval(id);
        submitRef.current();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [stage]);

  // ---------- Screens ----------
  if (stage === "loading") {
    return <div className="sq-wrap"><div className="card sq-center">Loading quiz…</div></div>;
  }

  if (stage === "error") {
    return (
      <div className="sq-wrap">
        <div className="card sq-center">
          <h2>Quiz unavailable</h2>
          <p className="muted">{pageError}</p>
        </div>
      </div>
    );
  }

  if (stage === "intro") {
    return (
      <div className="sq-wrap">
        <div className="card">
          <h1>{info.title}</h1>
          {info.subject && <p className="muted">{info.subject}</p>}
          {info.description && <p>{info.description}</p>}
          <div className="sq-meta">
            <span className="badge ok">{info.questionCount} questions</span>
            {info.durationMinutes && <span className="badge ok">{info.durationMinutes} min</span>}
          </div>
          <form onSubmit={handleStart} className="sq-form">
            <label>Your name</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required />
            <label>Roll number {info.requireRollNo ? "" : "(optional)"}</label>
            <input className="input" value={rollNo} onChange={(e) => setRollNo(e.target.value)} maxLength={50} required={info.requireRollNo} />
            {formError && <p className="sq-error">{formError}</p>}
            <button className="btn" disabled={starting || !name.trim()}>
              {starting ? "Starting…" : "Start quiz"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (stage === "result") {
    return (
      <div className="sq-wrap">
        <div className="card sq-center">
          <h2>Quiz submitted</h2>
          <div className="sq-score">{result.score} / {result.total}</div>
          <p className="muted">{result.percentage}%</p>
          {result.late && <p className="sq-error">Submitted after the time limit, so it was not scored.</p>}
        </div>
        {result.review && result.review.map((r, i) => (
          <div className="card" key={r.questionId}>
            <div className="sq-qnum">Question {i + 1}</div>
            <p className="sq-qtext">{r.text}</p>
            <p>
              Your answer:{" "}
              <span className={r.correct ? "sq-good" : "sq-bad"}>{r.selectedText ?? "Not answered"}</span>
            </p>
            {!r.correct && <p>Correct answer: <span className="sq-good">{r.correctText}</span></p>}
            {r.explanation && <p className="muted">{r.explanation}</p>}
          </div>
        ))}
      </div>
    );
  }

  // stage === "quiz"
  const total = session.questions.length;
  const answered = Object.keys(answers).length;
  return (
    <div className="sq-wrap">
      <div className="sq-sticky">
        <div className="sq-bar">
          <span>{answered} / {total} answered</span>
          {secondsLeft !== null && <span className={secondsLeft <= 60 ? "sq-bad" : ""}>⏱ {fmt(secondsLeft)}</span>}
        </div>
        <div className="sq-progress"><div style={{ width: `${(answered / total) * 100}%` }} /></div>
      </div>

      {session.questions.map((q, i) => (
        <div className="card" key={q.id}>
          <div className="sq-qnum">Question {i + 1}</div>
          <p className="sq-qtext">{q.text}</p>
          {q.options.map((o) => (
            <label key={o.optionIndex} className={`sq-option ${answers[q.id] === o.optionIndex ? "selected" : ""}`}>
              <input
                type="radio"
                name={q.id}
                checked={answers[q.id] === o.optionIndex}
                onChange={() => choose(q.id, o.optionIndex)}
              />
              <span>{o.text}</span>
            </label>
          ))}
        </div>
      ))}

      {formError && <p className="sq-error">{formError}</p>}
      <button
        className="btn sq-submit"
        disabled={submitting}
        onClick={() => {
          if (answered < total && !window.confirm(`You answered ${answered} of ${total}. Submit anyway?`)) return;
          submit();
        }}
      >
        {submitting ? "Submitting…" : "Submit quiz"}
      </button>
    </div>
  );
}