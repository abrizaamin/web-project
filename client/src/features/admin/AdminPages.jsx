/* AdminPages.jsx - Member 1 ke admin pages: Overview, Buyers, Sellers, Payments, Email outbox, Settings, Change password
   (legacy/admin/admin.js ke in sections se port) */
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { getErrorMessage, getFieldErrors } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../components/Toast.jsx";
import { Loading, ErrorBox, FieldError, useTitle, fmtDate, formatPKR } from "../../components/Feedback.jsx";
import { ChangePasswordForm } from "../profile/ProfilePage.jsx";

const Pill = ({ s }) => <span className={`pill pill-${String(s).replace(/[^A-Za-z]/g, "")}`}>{s}</span>;

/* Chhota hook: GET karo, loading/error sambhalo */
function useFetch(url, params) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(params || {});
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const res = await api.get(url, { params: JSON.parse(key) }); setData(res.data); }
    catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }, [url, key]);
  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load };
}

function Pager({ page, pages, onPage }) {
  if (!pages || pages <= 1) return null;
  return (
    <div className="pager">
      <button type="button" className="btn btn-outline btn-xs" disabled={page <= 1} onClick={() => onPage(page - 1)}>← Prev</button>
      <span>Page {page} of {pages}</span>
      <button type="button" className="btn btn-outline btn-xs" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next →</button>
    </div>
  );
}

/* ---------------- Overview ---------------- */
export function AdminOverview() {
  useTitle("Admin · Overview");
  const { data, error, loading, reload } = useFetch("/admin/overview");
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const c = data.counts;
  const stats = [
    ["Buyers", c.buyers], ["Sellers", c.sellers], ["Pending payments", c.pendingPayments], ["CNIC to verify", c.pendingSellers],
    ["Subscription revenue", formatPKR(data.subscriptionRevenue)], ["Orders", c.orders ?? "—"], ["Products", c.products ?? "—"], ["Shops", c.shops ?? "—"]
  ];
  return (
    <>
      <h1>Overview</h1>
      <div className="stat-grid">
        {stats.map(([label, value]) => <div className="stat-card" key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      <div className="admin-card">
        <h2 style={{ fontSize: "1.4rem" }}>Latest payments</h2>
        {data.recentPayments.length ? (
          <div className="table-scroll"><table className="admin-table">
            <thead><tr><th>Date</th><th>Seller</th><th>Plan</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>{data.recentPayments.map((p) => (
              <tr key={p._id}><td>{fmtDate(p.createdAt)}</td><td>{p.seller ? p.seller.name : "-"}</td><td>{p.planName}</td><td>{formatPKR(p.amount)}</td><td><Pill s={p.status} /></td></tr>
            ))}</tbody>
          </table></div>
        ) : <p className="muted">No payments yet.</p>}
        <Link to="/admin/payments" className="btn btn-outline btn-xs">All payments →</Link>
      </div>
      <div className="admin-card">
        <h2 style={{ fontSize: "1.4rem" }}>Plans ending in 7 days</h2>
        {data.expiringSoon.length ? (
          <ul className="plain-list">{data.expiringSoon.map((s) => <li key={s._id}><b>{s.name}</b> ({s.email}) — {fmtDate(s.paidUntil)}</li>)}</ul>
        ) : <p className="muted">Nothing ending soon.</p>}
      </div>
    </>
  );
}

/* ---------------- Buyers / Sellers list ---------------- */
function UsersTable({ role }) {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useFetch("/admin/users", { role, q: search || undefined, status: status || undefined, page });

  const toggle = async (u) => {
    const blocking = u.status === "active";
    let reason;
    if (blocking) {
      reason = window.prompt(`Why are you blocking ${u.name}? (shown to the user)`, "");
      if (reason === null) return;
    }
    try {
      await api.patch(`/admin/users/${u._id}/status`, { status: blocking ? "blocked" : "active", ...(reason ? { reason: reason.slice(0, 200) } : {}) });
      toast(blocking ? "User blocked" : "User unblocked");
      reload();
    } catch (err) { toast(getErrorMessage(err), "error"); }
  };

  const verify = async (u, decision) => {
    let note;
    if (decision === "rejected") {
      note = window.prompt("Reason for rejecting the CNIC (5+ characters):", "");
      if (!note) return;
    }
    try {
      await api.patch(`/admin/sellers/${u._id}/verification`, { decision, ...(note ? { note: note.slice(0, 200) } : {}) });
      toast(decision === "approved" ? "CNIC verified" : "CNIC rejected");
      reload();
    } catch (err) { toast(getErrorMessage(err), "error"); }
  };

  return (
    <>
      <form className="admin-toolbar" onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(q.trim()); }}>
        <input type="search" placeholder="Search name, email or phone" maxLength={60} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status">
          <option value="">All</option><option value="active">Active</option><option value="blocked">Blocked</option>
        </select>
        <button type="submit" className="btn btn-outline btn-xs">Search</button>
      </form>
      <ErrorBox message={error} onRetry={reload} />
      {loading && !data ? <Loading /> : null}
      {data ? (
        <div className="admin-card table-scroll">
          <table className="admin-table">
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th>{role === "seller" ? <><th>CNIC</th><th>Plan until</th></> : null}<th>Status</th><th></th></tr></thead>
            <tbody>
              {data.items.length ? data.items.map((u) => (
                <tr key={u._id}>
                  <td><strong>{u.name}</strong></td><td>{u.email}</td><td>{u.phone || "-"}</td><td>{fmtDate(u.createdAt)}</td>
                  {role === "seller" ? <>
                    <td>
                      {u.seller ? <>{u.seller.cnicMasked} <Pill s={u.seller.verification} /></> : "-"}
                      {u.seller && u.seller.hasCnicPhotos ? <div className="btn-row">
                        <a className="btn btn-outline btn-xs" href={`/api/admin/sellers/${u._id}/cnic/front`} target="_blank" rel="noopener noreferrer">Front</a>
                        <a className="btn btn-outline btn-xs" href={`/api/admin/sellers/${u._id}/cnic/back`} target="_blank" rel="noopener noreferrer">Back</a>
                      </div> : null}
                      {u.seller && u.seller.verification === "pending" ? <div className="btn-row">
                        <button type="button" className="btn btn-outline btn-xs" onClick={() => verify(u, "approved")}>Verify</button>
                        <button type="button" className="btn btn-outline btn-xs btn-danger" onClick={() => verify(u, "rejected")}>Reject</button>
                      </div> : null}
                    </td>
                    <td>{u.seller && u.seller.paidUntil ? fmtDate(u.seller.paidUntil) : "-"}</td>
                  </> : null}
                  <td><Pill s={u.status} /></td>
                  <td><button type="button" className={`btn btn-outline btn-xs ${u.status === "active" ? "btn-danger" : ""}`} onClick={() => toggle(u)}>{u.status === "active" ? "Block" : "Unblock"}</button></td>
                </tr>
              )) : <tr><td colSpan={role === "seller" ? 8 : 6} className="empty-row">No {role}s found.</td></tr>}
            </tbody>
          </table>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </div>
      ) : null}
    </>
  );
}

export function AdminBuyers() {
  useTitle("Admin · Buyers");
  return <><h1>Buyers</h1><UsersTable role="buyer" /></>;
}

export function AdminSellers() {
  useTitle("Admin · Sellers");
  return <><h1>Sellers</h1><p className="muted">Check CNIC photos before verifying. Photos are private and open with a short-lived link.</p><UsersTable role="seller" /></>;
}

/* ---------------- Payments ---------------- */
export function AdminPayments() {
  useTitle("Admin · Payments");
  const toast = useToast();
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const { data, error, loading, reload } = useFetch("/admin/payments", { status: status || undefined, page });

  const approve = async (p) => {
    if (!window.confirm(`Approve ${formatPKR(p.amount)} from ${p.seller ? p.seller.name : "seller"}? Their shop will go live for ${p.days} days.`)) return;
    setBusyId(p._id);
    try { await api.post(`/admin/payments/${p._id}/approve`); toast("Payment approved, seller notified"); reload(); }
    catch (err) { toast(getErrorMessage(err), "error"); }
    finally { setBusyId(null); }
  };
  const reject = async (p) => {
    const reason = window.prompt("Reason for rejecting (seller will see this):", "Transaction not found in our account");
    if (!reason) return;
    if (reason.trim().length < 5) { toast("Please write a clearer reason.", "error"); return; }
    setBusyId(p._id);
    try { await api.post(`/admin/payments/${p._id}/reject`, { reason: reason.trim().slice(0, 200) }); toast("Payment rejected, seller notified"); reload(); }
    catch (err) { toast(getErrorMessage(err), "error"); }
    finally { setBusyId(null); }
  };
  const runCheck = async () => {
    try { const { data: r } = await api.post("/admin/subscriptions/run-check"); toast(`Checked: ${r.reminded} reminders, ${r.expired} expired`); }
    catch (err) { toast(getErrorMessage(err), "error"); }
  };

  return (
    <>
      <h1>Payments</h1>
      <div className="admin-toolbar">
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status filter">
          <option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All</option>
        </select>
        <button type="button" className="btn btn-outline btn-xs" onClick={runCheck}>Run expiry check now</button>
      </div>
      <ErrorBox message={error} onRetry={reload} />
      {loading && !data ? <Loading /> : null}
      {data ? (
        <div className="admin-card table-scroll">
          <table className="admin-table">
            <thead><tr><th>Submitted</th><th>Seller</th><th>Plan</th><th>Amount</th><th>Method</th><th>TID</th><th>Proof</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {data.items.length ? data.items.map((p) => (
                <tr key={p._id}>
                  <td>{fmtDate(p.createdAt, true)}</td>
                  <td>{p.seller ? <><strong>{p.seller.name}</strong><br /><small>{p.seller.email}</small></> : "-"}</td>
                  <td>{p.planName}</td><td>{formatPKR(p.amount)}</td><td>{p.method}</td><td><code>{p.transactionRef}</code></td>
                  <td>{p.hasProof ? <a className="btn btn-outline btn-xs" href={`/api/admin/payments/${p._id}/proof`} target="_blank" rel="noopener noreferrer">View</a> : "-"}</td>
                  <td><Pill s={p.status} />{p.periodEnd ? <><br /><small>until {fmtDate(p.periodEnd)}</small></> : null}{p.rejectReason ? <><br /><small>{p.rejectReason}</small></> : null}</td>
                  <td>{p.status === "pending" ? <div className="btn-col">
                    <button type="button" className="btn btn-main btn-xs" disabled={busyId === p._id} onClick={() => approve(p)}>Approve</button>
                    <button type="button" className="btn btn-outline btn-xs btn-danger" disabled={busyId === p._id} onClick={() => reject(p)}>Reject</button>
                  </div> : null}</td>
                </tr>
              )) : <tr><td colSpan={9} className="empty-row">No payments here.</td></tr>}
            </tbody>
          </table>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </div>
      ) : null}
    </>
  );
}

/* ---------------- Email outbox ---------------- */
export function AdminEmails() {
  useTitle("Admin · Email outbox");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const { data, error, loading, reload } = useFetch("/admin/emails", { page });
  return (
    <>
      <h1>Email outbox</h1>
      <p className="muted">Every email the site sends. "simulated" = saved only (SMTP not set up yet).</p>
      <ErrorBox message={error} onRetry={reload} />
      {loading && !data ? <Loading /> : null}
      {data ? (
        <div className="admin-card table-scroll">
          <table className="admin-table">
            <thead><tr><th>Sent</th><th>To</th><th>Subject</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {data.items.length ? data.items.map((m) => (
                <tr key={m._id}>
                  <td>{fmtDate(m.createdAt, true)}</td><td>{m.to}</td><td>{m.subject}</td><td><Pill s={m.status} /></td>
                  <td><button type="button" className="btn btn-outline btn-xs" onClick={() => setOpen(open === m._id ? null : m._id)}>{open === m._id ? "Hide" : "Read"}</button>
                    {open === m._id ? <pre className="email-body">{m.body}</pre> : null}</td>
                </tr>
              )) : <tr><td colSpan={5} className="empty-row">No emails yet.</td></tr>}
            </tbody>
          </table>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </div>
      ) : null}
    </>
  );
}

/* ---------------- Settings ---------------- */
export function AdminSettings() {
  useTitle("Admin · Settings");
  const toast = useToast();
  const { data, error, loading, reload } = useFetch("/admin/settings");
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setForm(JSON.parse(JSON.stringify(data.settings))); }, [data]);

  if (loading && !form) return <Loading />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!form) return null;

  const setPlan = (i, k, v) => setForm((f) => ({ ...f, plans: f.plans.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }));
  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const body = {
        plans: form.plans.map((p) => ({ key: p.key, name: String(p.name).trim(), price: Math.round(Number(p.price)), days: Math.round(Number(p.days)), note: String(p.note || "").trim() })),
        graceDays: Math.round(Number(form.graceDays)),
        reminderDays: Math.round(Number(form.reminderDays)),
        paymentAccounts: { bank: form.paymentAccounts.bank.trim(), easypaisa: form.paymentAccounts.easypaisa.trim(), jazzcash: form.paymentAccounts.jazzcash.trim() },
        supportEmail: form.supportEmail.trim()
      };
      await api.put("/admin/settings", body);
      toast("Settings saved");
      reload();
    } catch (err) { setErrors(getFieldErrors(err)); toast(getErrorMessage(err), "error"); }
    finally { setBusy(false); }
  };

  return (
    <>
      <h1>Settings</h1>
      <form className="admin-card" onSubmit={save} noValidate style={{ maxWidth: 760 }}>
        <h2 style={{ fontSize: "1.3rem" }}>Seller plans</h2>
        <div className="table-scroll"><table className="admin-table">
          <thead><tr><th>Plan</th><th>Name</th><th>Price (Rs)</th><th>Days</th><th>Badge</th></tr></thead>
          <tbody>{form.plans.map((p, i) => (
            <tr key={p.key}>
              <td><code>{p.key}</code></td>
              <td><input aria-label={`${p.key} name`} maxLength={30} value={p.name} onChange={(e) => setPlan(i, "name", e.target.value)} /></td>
              <td><input aria-label={`${p.key} price`} type="number" min={0} max={1000000} value={p.price} onChange={(e) => setPlan(i, "price", e.target.value)} /></td>
              <td><input aria-label={`${p.key} days`} type="number" min={1} max={730} value={p.days} onChange={(e) => setPlan(i, "days", e.target.value)} /></td>
              <td><input aria-label={`${p.key} badge`} maxLength={40} value={p.note || ""} onChange={(e) => setPlan(i, "note", e.target.value)} /></td>
            </tr>
          ))}</tbody>
        </table></div>
        <FieldError text={errors.plans} />
        <div className="form-grid">
          <div className="field"><label htmlFor="stGrace">Grace days after plan ends</label>
            <input id="stGrace" type="number" min={0} max={14} value={form.graceDays} onChange={(e) => setForm({ ...form, graceDays: e.target.value })} /><FieldError text={errors.graceDays} /></div>
          <div className="field"><label htmlFor="stRem">Reminder (days before end)</label>
            <input id="stRem" type="number" min={1} max={14} value={form.reminderDays} onChange={(e) => setForm({ ...form, reminderDays: e.target.value })} /><FieldError text={errors.reminderDays} /></div>
          <div className="field field-wide"><label htmlFor="stSup">Support email</label>
            <input id="stSup" type="email" maxLength={100} value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} /><FieldError text={errors.supportEmail} /></div>
        </div>
        <h2 style={{ fontSize: "1.3rem" }}>Where sellers send payment</h2>
        {["bank", "easypaisa", "jazzcash"].map((k) => (
          <div className="field" key={k}><label htmlFor={`acc-${k}`}>{k === "bank" ? "Bank transfer" : k === "easypaisa" ? "Easypaisa" : "JazzCash"}</label>
            <input id={`acc-${k}`} maxLength={200} value={form.paymentAccounts[k]} onChange={(e) => setForm({ ...form, paymentAccounts: { ...form.paymentAccounts, [k]: e.target.value } })} /></div>
        ))}
        <button type="submit" className="btn btn-main" disabled={busy}>{busy ? "Saving..." : "Save settings"}</button>
      </form>
    </>
  );
}

/* ---------------- Change password (pehli login par lazmi) ---------------- */
export function AdminChangePassword() {
  useTitle("Admin · Change password");
  const { user } = useAuth();
  const navigate = useNavigate();
  const forced = user && user.mustChangePassword;
  return (
    <div className="admin-card" style={{ maxWidth: 520 }}>
      <h1>Change password</h1>
      {forced ? <p className="sub-pending">For security, please set a new password before using the admin panel.</p> : null}
      <ChangePasswordForm onDone={() => navigate("/admin", { replace: true })} />
    </div>
  );
}
