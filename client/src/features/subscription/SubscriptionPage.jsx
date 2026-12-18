/* SubscriptionPage.jsx - Seller plan + payment proof (legacy/html/subscription.html se port) */
import { useCallback, useEffect, useState } from "react";
import api, { getErrorMessage, getFieldErrors } from "../../lib/api.js";
import { useToast } from "../../components/Toast.jsx";
import { Loading, ErrorBox, FieldError, useTitle, fmtDate, formatPKR } from "../../components/Feedback.jsx";

const STATE_TEXT = {
  unpaid: ["Not active", "Choose a plan and send payment to make your shop live."],
  active: ["Active", "Your shop is live."],
  grace: ["Grace period", "Your plan ended. Renew now — your shop will be hidden after the grace period."],
  expired: ["Expired", "Your shop is hidden. Renew to go live again."]
};
const METHODS = [["easypaisa", "Easypaisa"], ["jazzcash", "JazzCash"], ["bank", "Bank transfer"]];

export default function SubscriptionPage() {
  useTitle("My seller plan");
  const toast = useToast();
  const [plans, setPlans] = useState(null);
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ plan: "monthly", method: "easypaisa", transactionRef: "" });
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [p, m] = await Promise.all([api.get("/subscriptions/plans"), api.get("/subscriptions/me")]);
      setPlans(p.data); setMe(m.data);
    } catch (err) { setError(getErrorMessage(err)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const onFile = (e) => {
    const f = e.target.files && e.target.files[0];
    if (f && !["image/jpeg", "image/png", "image/webp"].includes(f.type)) { setErrors({ proof: "JPG, PNG or WEBP only." }); setFile(null); return; }
    if (f && f.size > 2 * 1024 * 1024) { setErrors({ proof: "Max 2 MB." }); setFile(null); return; }
    setErrors((x) => ({ ...x, proof: undefined }));
    setFile(f || null);
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    const tid = form.transactionRef.trim().toUpperCase();
    if (!/^[A-Z0-9-]{6,40}$/.test(tid)) errs.transactionRef = "Enter the transaction ID from your receipt.";
    if (!file) errs.proof = "Upload a screenshot of the payment.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const fd = new FormData();
    fd.append("plan", form.plan);
    fd.append("method", form.method);
    fd.append("transactionRef", tid);
    fd.append("proof", file);
    setBusy(true);
    try {
      await api.post("/subscriptions/payments", fd);
      toast("Payment proof sent! We'll verify it soon.");
      setForm((f) => ({ ...f, transactionRef: "" })); setFile(null);
      load();
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast(getErrorMessage(err), "error");
    } finally { setBusy(false); }
  };

  if (error) return <main className="page-shell"><ErrorBox message={error} onRetry={load} /></main>;
  if (!plans || !me) return <main className="page-shell"><Loading /></main>;

  const [label, help] = STATE_TEXT[me.state] || STATE_TEXT.unpaid;
  const chosen = plans.plans.find((p) => p.key === form.plan);

  return (
    <main className="page-shell sub-page" style={{ maxWidth: 900 }}>
      <h1>My seller plan</h1>
      <section className={`sub-status sub-${me.state}`}>
        <strong>{label}</strong>
        <p>{help}</p>
        {me.paidUntil ? <p>Paid until <b>{fmtDate(me.paidUntil)}</b>{me.state === "active" ? ` · ${me.daysLeft} day(s) left` : ""}</p> : null}
      </section>

      <h2>Choose a plan</h2>
      <div className="plan-grid" role="radiogroup" aria-label="Plans">
        {plans.plans.map((p) => (
          <label key={p.key} className={`plan-card ${form.plan === p.key ? "is-on" : ""}`}>
            <input type="radio" name="plan" value={p.key} checked={form.plan === p.key} onChange={() => setForm({ ...form, plan: p.key })} />
            <span className="plan-name">{p.name}</span>
            <span className="plan-price">{formatPKR(p.price)}</span>
            <span className="muted">{p.days} days</span>
            {p.note ? <em className="plan-note">{p.note}</em> : null}
          </label>
        ))}
      </div>

      {me.hasPending ? (
        <p className="sub-pending">⏳ Your last payment is waiting for admin review. You can send a new one after it is checked.</p>
      ) : (
        <form className="profile-card" onSubmit={submit} noValidate>
          <h2>Send payment proof</h2>
          <p>Send <b>{chosen ? formatPKR(chosen.price) : ""}</b> to one of these accounts, then upload the screenshot.</p>
          <ul className="pay-accounts">
            {METHODS.map(([k, name]) => <li key={k}><b>{name}:</b> {plans.paymentAccounts[k]}</li>)}
          </ul>
          <div className="form-grid">
            <div className="field"><label htmlFor="sMethod">Paid with</label>
              <select id="sMethod" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                {METHODS.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
              </select></div>
            <div className="field"><label htmlFor="sTid">Transaction ID</label>
              <input id="sTid" maxLength={40} value={form.transactionRef} onChange={(e) => setForm({ ...form, transactionRef: e.target.value })} />
              <FieldError text={errors.transactionRef} /></div>
            <div className="field field-wide"><label htmlFor="sProof">Payment screenshot</label>
              <input id="sProof" type="file" accept="image/jpeg,image/png,image/webp" onChange={onFile} />
              <FieldError text={errors.proof} /></div>
          </div>
          <button type="submit" className="btn btn-main" disabled={busy}>{busy ? "Sending..." : "Send for verification"}</button>
        </form>
      )}

      <h2>Payment history</h2>
      {me.payments.length ? (
        <div className="table-scroll"><table className="simple-table">
          <thead><tr><th>Date</th><th>Plan</th><th>Amount</th><th>Method</th><th>Transaction</th><th>Status</th></tr></thead>
          <tbody>{me.payments.map((p) => (
            <tr key={p._id}><td>{fmtDate(p.createdAt)}</td><td>{p.planName}</td><td>{formatPKR(p.amount)}</td><td>{p.method}</td><td>{p.transactionRef}</td>
              <td><span className={`pill pill-${p.status}`}>{p.status}</span>{p.rejectReason ? <><br /><small>{p.rejectReason}</small></> : null}</td></tr>
          ))}</tbody>
        </table></div>
      ) : <p className="muted">No payments yet.</p>}
    </main>
  );
}
