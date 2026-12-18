/* ProfilePage.jsx - Profile, saved addresses, password change (legacy/js/profile.js se port) */
import { useEffect, useState } from "react";
import api, { getErrorMessage, getFieldErrors } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../components/Toast.jsx";
import { useTitle, FieldError, ErrorBox } from "../../components/Feedback.jsx";
import { rules } from "../auth/validation.js";

const EMPTY_ADDR = { label: "Home", fullName: "", phone: "", line1: "", city: "", province: "", postalCode: "", isDefault: false };
const PROVINCES = ["", "Punjab", "Sindh", "Khyber Pakhtunkhwa", "Balochistan", "Islamabad Capital Territory", "Gilgit-Baltistan", "Azad Kashmir"];

function DetailsForm() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    const errs = { name: rules.name(form.name), phone: rules.phone(form.phone) };
    Object.keys(errs).forEach((k) => { if (!errs[k]) delete errs[k]; });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const { data } = await api.patch("/users/me", { name: form.name.trim(), phone: form.phone.replace(/[\s-]/g, "") });
      setUser(data.user);
      toast("Profile saved");
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast(getErrorMessage(err), "error");
    } finally { setBusy(false); }
  };

  const onAvatar = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { toast("Please choose a JPG, PNG or WEBP image.", "error"); return; }
    if (file.size > 2 * 1024 * 1024) { toast("Image must be under 2 MB.", "error"); return; }
    const fd = new FormData();
    fd.append("avatar", file);
    try {
      const { data } = await api.post("/users/me/avatar", fd);
      setUser(data.user);
      toast("Photo updated");
    } catch (err) { toast(getErrorMessage(err), "error"); }
  };

  return (
    <section className="profile-card">
      <h2>Your details</h2>
      <div className="avatar-row">
        {user.avatarUrl ? <img className="avatar" src={user.avatarUrl} alt="" /> : <span className="avatar avatar-empty" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>}
        <label className="btn btn-outline btn-sm">Change photo<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onAvatar} /></label>
      </div>
      <form onSubmit={save} noValidate>
        <div className="field"><label htmlFor="pName">Full name</label>
          <input id="pName" maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /><FieldError text={errors.name} /></div>
        <div className="field"><label htmlFor="pEmail">Email</label>
          <input id="pEmail" value={user.email} disabled /><small className="muted">Email can't be changed.</small></div>
        <div className="field"><label htmlFor="pPhone">Mobile</label>
          <input id="pPhone" maxLength={13} placeholder="03XXXXXXXXX" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /><FieldError text={errors.phone} /></div>
        <button type="submit" className="btn btn-main" disabled={busy}>{busy ? "Saving..." : "Save details"}</button>
      </form>
    </section>
  );
}

function AddressForm({ initial, onCancel, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(initial || EMPTY_ADDR);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (rules.name(form.fullName)) errs.fullName = rules.name(form.fullName);
    if (!/^03\d{9}$/.test(form.phone.replace(/[\s-]/g, ""))) errs.phone = "Use format 03XXXXXXXXX.";
    if (form.line1.trim().length < 5) errs.line1 = "Please write your full address.";
    if (form.city.trim().length < 2) errs.city = "Enter a city.";
    if (form.postalCode && !/^\d{5}$/.test(form.postalCode)) errs.postalCode = "Postal code is 5 digits.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const body = {
      label: form.label.trim() || "Home", fullName: form.fullName.trim(), phone: form.phone.replace(/[\s-]/g, ""),
      line1: form.line1.trim(), city: form.city.trim(), province: form.province, postalCode: form.postalCode.trim(), isDefault: Boolean(form.isDefault)
    };
    setBusy(true);
    try {
      const { data } = initial && initial._id
        ? await api.put(`/users/me/addresses/${initial._id}`, body)
        : await api.post("/users/me/addresses", body);
      toast("Address saved");
      onSaved(data.addresses);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast(getErrorMessage(err), "error");
    } finally { setBusy(false); }
  };

  return (
    <form className="address-form" onSubmit={submit} noValidate>
      <div className="form-grid">
        <div className="field"><label htmlFor="aLabel">Label</label><input id="aLabel" maxLength={20} value={form.label} onChange={set("label")} placeholder="Home / Office" /></div>
        <div className="field"><label htmlFor="aName">Full name</label><input id="aName" maxLength={60} value={form.fullName} onChange={set("fullName")} /><FieldError text={errors.fullName} /></div>
        <div className="field"><label htmlFor="aPhone">Mobile</label><input id="aPhone" maxLength={13} value={form.phone} onChange={set("phone")} placeholder="03XXXXXXXXX" /><FieldError text={errors.phone} /></div>
        <div className="field"><label htmlFor="aCity">City</label><input id="aCity" maxLength={40} value={form.city} onChange={set("city")} /><FieldError text={errors.city} /></div>
        <div className="field field-wide"><label htmlFor="aLine">Address</label><input id="aLine" maxLength={120} value={form.line1} onChange={set("line1")} placeholder="House, street, area" /><FieldError text={errors.line1} /></div>
        <div className="field"><label htmlFor="aProv">Province</label>
          <select id="aProv" value={form.province} onChange={set("province")}>{PROVINCES.map((p) => <option key={p} value={p}>{p || "Select"}</option>)}</select></div>
        <div className="field"><label htmlFor="aPost">Postal code</label><input id="aPost" maxLength={5} inputMode="numeric" value={form.postalCode} onChange={set("postalCode")} /><FieldError text={errors.postalCode} /></div>
      </div>
      <label className="check-row"><input type="checkbox" checked={Boolean(form.isDefault)} onChange={set("isDefault")} /> Use as default address</label>
      <div className="btn-row">
        <button type="submit" className="btn btn-main" disabled={busy}>{busy ? "Saving..." : "Save address"}</button>
        <button type="button" className="btn btn-outline" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function Addresses() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(user.addresses || []);
  const [editing, setEditing] = useState(null); // null | "new" | address
  const sync = (addresses) => { setList(addresses); setUser((u) => ({ ...u, addresses })); setEditing(null); };

  const remove = async (a) => {
    if (!window.confirm(`Delete the "${a.label}" address?`)) return;
    try { const { data } = await api.delete(`/users/me/addresses/${a._id}`); sync(data.addresses); toast("Address deleted"); }
    catch (err) { toast(getErrorMessage(err), "error"); }
  };
  const makeDefault = async (a) => {
    try { const { data } = await api.patch(`/users/me/addresses/${a._id}/default`); sync(data.addresses); }
    catch (err) { toast(getErrorMessage(err), "error"); }
  };

  return (
    <section className="profile-card">
      <div className="card-head"><h2>Saved addresses</h2>
        {list.length < 5 && !editing ? <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing("new")}>+ Add address</button> : null}</div>
      {editing ? <AddressForm initial={editing === "new" ? null : editing} onCancel={() => setEditing(null)} onSaved={sync} /> : null}
      {!list.length && !editing ? <p className="muted">No saved addresses yet. Add one for faster checkout.</p> : null}
      <ul className="address-list">
        {list.map((a) => (
          <li key={a._id} className={`address-item ${a.isDefault ? "is-default" : ""}`}>
            <div>
              <strong>{a.label}</strong>{a.isDefault ? <span className="pill pill-default">Default</span> : null}
              <p>{a.fullName} · {a.phone}<br />{a.line1}, {a.city}{a.province ? `, ${a.province}` : ""} {a.postalCode}</p>
            </div>
            <div className="btn-col">
              <button type="button" className="btn btn-outline btn-xs" onClick={() => setEditing(a)}>Edit</button>
              {!a.isDefault ? <button type="button" className="btn btn-outline btn-xs" onClick={() => makeDefault(a)}>Make default</button> : null}
              <button type="button" className="btn btn-outline btn-xs btn-danger" onClick={() => remove(a)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ChangePasswordForm({ onDone }) {
  const { setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const errs = {};
    if (!form.currentPassword) errs.currentPassword = "Enter your current password.";
    const pw = rules.password(form.newPassword); if (pw) errs.newPassword = pw;
    if (form.confirm !== form.newPassword) errs.confirm = "Passwords don't match.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const { data } = await api.patch("/auth/password", { currentPassword: form.currentPassword, newPassword: form.newPassword });
      setUser(data.user);
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
      toast("Password changed. Other devices were logged out.");
      if (onDone) onDone(data.user);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="field"><label htmlFor="cpCur">Current password</label>
        <input type="password" id="cpCur" maxLength={64} autoComplete="current-password" value={form.currentPassword} onChange={set("currentPassword")} /><FieldError text={errors.currentPassword} /></div>
      <div className="field"><label htmlFor="cpNew">New password</label>
        <input type="password" id="cpNew" maxLength={64} autoComplete="new-password" value={form.newPassword} onChange={set("newPassword")} /><FieldError text={errors.newPassword} /></div>
      <div className="field"><label htmlFor="cpConf">Confirm new password</label>
        <input type="password" id="cpConf" maxLength={64} autoComplete="new-password" value={form.confirm} onChange={set("confirm")} /><FieldError text={errors.confirm} /></div>
      <ErrorBox message={error} />
      <button type="submit" className="btn btn-main" disabled={busy}>{busy ? "Saving..." : "Change password"}</button>
    </form>
  );
}

export default function ProfilePage() {
  useTitle("My profile");
  const { refresh } = useAuth();
  useEffect(() => { refresh(); }, [refresh]); // taaza data (addresses waghera)
  return (
    <main className="page-shell profile-page">
      <h1>My profile</h1>
      <div className="profile-grid">
        <DetailsForm />
        <section className="profile-card"><h2>Change password</h2><ChangePasswordForm /></section>
      </div>
      <Addresses />
    </main>
  );
}
