/* AdminLogin.jsx - Alag admin login (legacy/admin/admin-login.js se port) */
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { getErrorMessage } from "../../lib/api.js";
import { useTitle } from "../../components/Feedback.jsx";

export default function AdminLogin() {
  useTitle("Admin login");
  const { user, adminLogin } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user && user.role === "admin") return <Navigate to="/admin" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.email.trim() || !form.password) { setError("Enter email and password."); return; }
    setBusy(true);
    try {
      const u = await adminLogin(form.email.trim(), form.password);
      navigate(u.mustChangePassword ? "/admin/change-password" : "/admin", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Login failed."));
      setForm((f) => ({ ...f, password: "" }));
    } finally { setBusy(false); }
  };

  return (
    <div className="pg-admin">
      <div className="admin-auth">
        <div className="admin-login-card">
          <img src="/images/logo.png" alt="" className="admin-login-logo" />
          <h1>Admin Panel</h1>
          <p className="muted">Whimsy Potli staff only</p>
          <form onSubmit={submit} noValidate autoComplete="off">
            <div className="field"><label htmlFor="adEmail">Admin email</label>
              <input id="adEmail" type="email" maxLength={100} autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="field"><label htmlFor="adPass">Password</label>
              <input id="adPass" type="password" maxLength={64} autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
            <button type="submit" className="btn-main" disabled={busy}>{busy ? "Checking..." : "Log in"}</button>
            <p className="form-error" role="alert">{error}</p>
          </form>
          <Link to="/" className="admin-back">← Back to shop</Link>
        </div>
      </div>
    </div>
  );
}
