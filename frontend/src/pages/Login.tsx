import { useState } from "react";
import { api } from "../api/client";
import type { Session } from "../types";
import { ErrorMessage, Field, Icon } from "../components/UI";
export default function Login({ onLogin }: { onLogin: (s: Session) => void }) {
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <main className="login">
      <div className="login-card">
        <div className="brand">
          <span className="brand-mark">
            <Icon name="box" />
          </span>
          <span>Order Tracker</span>
        </div>
        <h1>Welcome back</h1>
        <p>Sign in to manage your purchases.</p>
        <ErrorMessage message={error} />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              onLogin(await api.login(username, password));
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Username">
            <input
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </Field>
          <Field label="Password">
            <input
              required
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <button className="button primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
