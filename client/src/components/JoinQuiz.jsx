import { useState } from "react";
import { useNavigate } from "react-router-dom";

// Accepts a full link (https://.../q/CODE?x=1) or just the code, and returns the code
function extractCode(input) {
  const text = input.trim();
  const match = text.match(/\/q\/([A-Za-z0-9_-]+)/);
  const code = match ? match[1] : text;
  return /^[A-Za-z0-9_-]{6,40}$/.test(code) ? code : null;
}

export default function JoinQuiz() {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const navigate = useNavigate();

  async function handleJoin(e) {
    e.preventDefault();
    setError("");
    const code = extractCode(value);
    if (!code) {
      setError("Please enter a valid quiz code or paste the quiz link.");
      return;
    }
    setChecking(true);
    try {
      // Check the code first so students get a clear message
      const res = await fetch(`/api/quizzes/${code}`);
      if (res.status === 404) return setError("No quiz found for this code. Check it and try again.");
      if (res.status === 403) return setError("This quiz is not open right now.");
      if (!res.ok) return setError("Something went wrong. Please try again.");
      navigate(`/q/${code}`);
    } catch {
      setError("Could not reach the server. Check your internet and try again.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <section className="card join-card">
      <h2>Join a quiz</h2>
      <p className="muted">Enter the quiz code, or paste the link your teacher shared.</p>
      <form onSubmit={handleJoin} className="join-form">
        <input
          className="input"
          placeholder="Quiz code or link"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <button className="btn" disabled={checking || !value.trim()}>
          {checking ? "Checking…" : "Join"}
        </button>
      </form>
      {error && <p className="join-error">{error}</p>}
    </section>
  );
}