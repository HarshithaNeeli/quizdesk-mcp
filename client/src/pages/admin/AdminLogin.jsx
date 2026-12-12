import { useState } from "react";
import { adminApi } from "./adminApi.js";

export default function AdminLogin({ onLoggedIn }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await adminApi("login", { method: "POST", body: JSON.stringify({ username, password }) });
      onLoggedIn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 420, paddingTop: 60 }}>
      <div className="brand" style={{ textAlign: "center", marginBottom: 16 }}>Quiz<span>Desk</span></div>
      <form className="card" onSubmit={handleSubmit}>
        <h2>Teacher portal</h2>
        <p className="muted">Enter your username and password to open your dashboard.</p>

        <label style={{ fontWeight: 600 }}>Username</label>
        <input
          className="input"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Type admin here"
          autoComplete="username"
          required
        />

        <label style={{ fontWeight: 600, display: "block", marginTop: 12 }}>Password</label>
        <input
          className="input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Type 123456 here"
          autoComplete="current-password"
          required
        />

        {error && <p className="sq-error">{error}</p>}
        <button className="btn" style={{ width: "100%", marginTop: 16 }} disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p className="muted" style={{ marginTop: 12, marginBottom: 0 }}>
          Testing? Username <b>admin</b>, password <b>123456</b>.
        </p>
      </form>
    </div>
  );
}