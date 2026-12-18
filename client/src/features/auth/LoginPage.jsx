/* LoginPage.jsx - Buyer + seller login (legacy/js/auth.js se port)
   Demo credentials page par NAHI (PDF rule). Lockout server par hai (5 ghalat = 10 min). */
import { useCallback, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth, safeNext, homeFor } from "../../context/AuthContext.jsx";
import { getErrorMessage } from "../../lib/api.js";
import { useTitle } from "../../components/Feedback.jsx";
import { useToast } from "../../components/Toast.jsx";
import { Page } from "../../components/Layout.jsx";
import GoogleButton from "./GoogleButton.jsx";

export default function LoginPage() {
  useTitle("Log in");
  const { login, googleLogin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const [form, setForm] = useState({ email: "", password: "" });
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const goAfterLogin = useCallback((user) => {
    const dest = user.role === "buyer" ? safeNext(sp.get("next"), "/") : homeFor(user);
    toast(`Welcome back, ${String(user.name).split(" ")[0]}!`);
    navigate(dest, { replace: true });
  }, [navigate, sp, toast]);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.email.trim() || !form.password) { setError("Please enter your email and password."); return; }
    setBusy(true);
    try {
      goAfterLogin(await login(form.email.trim(), form.password));
    } catch (err) {
      setError(getErrorMessage(err, "Login failed. Please try again."));
      setForm((f) => ({ ...f, password: "" }));
    } finally {
      setBusy(false);
    }
  };

  const onGoogle = useCallback(async (credential) => {
    setError("");
    try { goAfterLogin(await googleLogin(credential)); } catch (err) { setError(getErrorMessage(err, "Google sign-in failed.")); }
  }, [googleLogin, goAfterLogin]);

  return (
    <Page scope="pg-auth">
      <main className="auth-wrap">
        <aside className="auth-side">
          <p className="hand">good to see you again</p>
          <h2>Your handmade picks are waiting</h2>
          <ul><li>Check your cart, wishlist and orders</li><li>Sellers: manage products, orders and your plan</li></ul>
        </aside>
        <form className="auth-card" noValidate autoComplete="on" onSubmit={submit}>
          <h2>Log in</h2>
          <p className="sub">Buyers and sellers log in here.</p>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input type="email" id="email" name="email" maxLength={100} autoComplete="username" required value={form.email} onChange={onChange} />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input type={show ? "text" : "password"} id="password" name="password" maxLength={64} autoComplete="current-password" required value={form.password} onChange={onChange} />
            <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)}>{show ? "Hide password" : "Show password"}</button>
          </div>
          <button type="submit" className="btn-main" disabled={busy}>{busy ? "Logging in..." : "Log in"}</button>
          <p className="form-error" role="alert">{error}</p>
          <GoogleButton onCredential={onGoogle} />
          <p className="switch">New here? <Link to="/signup">Create a buyer account</Link><br />Want to sell? <Link to="/seller/register">Register as a seller</Link></p>
        </form>
      </main>
    </Page>
  );
}
