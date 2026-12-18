/* SignupPage.jsx - Buyer account banana (legacy/js/auth.js se port) */
import { useCallback, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth, safeNext } from "../../context/AuthContext.jsx";
import { getErrorMessage, getFieldErrors } from "../../lib/api.js";
import { useTitle, FieldError } from "../../components/Feedback.jsx";
import { useToast } from "../../components/Toast.jsx";
import { Page } from "../../components/Layout.jsx";
import GoogleButton from "./GoogleButton.jsx";
import { rules, passwordStrength } from "./validation.js";

export default function SignupPage() {
  useTitle("Sign up");
  const { register, googleLogin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [agree, setAgree] = useState(false);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const check = () => {
    const e = {
      name: rules.name(form.name),
      email: rules.email(form.email),
      phone: rules.phone(form.phone),
      password: rules.password(form.password),
      confirm: form.confirm === form.password ? "" : "Passwords don't match."
    };
    Object.keys(e).forEach((k) => { if (!e[k]) delete e[k]; });
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError("");
    const e = check();
    setErrors(e);
    if (Object.keys(e).length) return;
    if (!agree) { setError("Please accept the terms to continue."); return; }
    setBusy(true);
    try {
      const payload = { name: form.name.trim(), email: form.email.trim(), password: form.password };
      if (form.phone.trim()) payload.phone = form.phone.trim();
      const user = await register(payload);
      toast(`Welcome, ${user.name.split(" ")[0]}! 🎀`);
      navigate(safeNext(sp.get("next"), "/"), { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setError(getErrorMessage(err, "Sign up failed. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const onGoogle = useCallback(async (credential) => {
    try { await googleLogin(credential); navigate("/", { replace: true }); } catch (err) { setError(getErrorMessage(err)); }
  }, [googleLogin, navigate]);

  return (
    <Page scope="pg-auth">
      <main className="auth-wrap">
        <aside className="auth-side">
          <p className="hand">join the potli</p>
          <h2>Handmade gifts from small Pakistani makers</h2>
          <ul><li>Save favourites to your wishlist</li><li>Track every order</li><li>Get updates by email</li></ul>
        </aside>
        <form className="auth-card" noValidate onSubmit={submit}>
          <h2>Create account</h2>
          <p className="sub">For buyers. Sellers: <Link to="/seller/register">register here</Link>.</p>
          <div className="field">
            <label htmlFor="name">Full name</label>
            <input id="name" name="name" maxLength={60} autoComplete="name" value={form.name} onChange={onChange} aria-invalid={Boolean(errors.name)} />
            <FieldError text={errors.name} />
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input type="email" id="email" name="email" maxLength={100} autoComplete="email" value={form.email} onChange={onChange} aria-invalid={Boolean(errors.email)} />
            <FieldError text={errors.email} />
          </div>
          <div className="field">
            <label htmlFor="phone">Mobile (optional)</label>
            <input type="tel" id="phone" name="phone" maxLength={13} placeholder="03XXXXXXXXX" autoComplete="tel" value={form.phone} onChange={onChange} aria-invalid={Boolean(errors.phone)} />
            <FieldError text={errors.phone} />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input type="password" id="password" name="password" maxLength={64} autoComplete="new-password" value={form.password} onChange={onChange} aria-invalid={Boolean(errors.password)} aria-describedby="pwHelp" />
            <small id="pwHelp" className="muted">8+ characters with upper, lower, number and symbol. {form.password ? `Strength: ${passwordStrength(form.password)}` : ""}</small>
            <FieldError text={errors.password} />
          </div>
          <div className="field">
            <label htmlFor="confirm">Confirm password</label>
            <input type="password" id="confirm" name="confirm" maxLength={64} autoComplete="new-password" value={form.confirm} onChange={onChange} aria-invalid={Boolean(errors.confirm)} />
            <FieldError text={errors.confirm} />
          </div>
          <label className="check-row"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I agree to the terms and privacy policy</label>
          <button type="submit" className="btn-main" disabled={busy}>{busy ? "Creating..." : "Create account"}</button>
          <p className="form-error" role="alert">{error}</p>
          <GoogleButton onCredential={onGoogle} text="signup_with" />
          <p className="switch">Already have an account? <Link to="/login">Log in</Link></p>
        </form>
      </main>
    </Page>
  );
}
