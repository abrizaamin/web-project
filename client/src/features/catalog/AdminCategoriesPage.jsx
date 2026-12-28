/* AdminCategoriesPage.jsx - /admin/categories  Add, edit and delete categories and sub categories (owner: Member 2) */
import { useCallback, useEffect, useState } from "react";
import api, { getErrorMessage, getFieldErrors } from "../../lib/api.js";
import { ErrorBox, FieldError, Loading, useTitle } from "../../components/Feedback.jsx";
import { useToast } from "../../components/Toast.jsx";
import { forgetCategories } from "./useCategories.js";
import "./catalog.css";

const EMPTY = { name: "", emoji: "", image: "", sortOrder: "100", detailFields: "" };
const toForm = (c) => ({ name: c.name, emoji: c.emoji, image: c.image || "", sortOrder: String(c.sortOrder), detailFields: (c.detailFields || []).join(", ") });

/* What the user typed -> what the API expects */
function toBody(form) {
  const body = {
    name: form.name.trim(),
    image: form.image.trim(),
    sortOrder: Number(form.sortOrder || 100),
    detailFields: form.detailFields.split(",").map((s) => s.trim()).filter(Boolean)
  };
  if (form.emoji.trim()) body.emoji = form.emoji.trim(); // left out = the default emoji
  return body;
}

function CategoryForm({ category, onSaved, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState(category ? toForm(category) : EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      if (category) await api.patch(`/categories/${category._id}`, toBody(form));
      else await api.post("/categories", toBody(form));
      toast(category ? "Category saved" : "Category added");
      onSaved();
      if (!category) onClose();
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast(getErrorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const field = (name, label, props = {}) => (
    <div className={`field ${props.wide ? "field-wide" : ""}`}>
      <label htmlFor={`cat-${name}`}>{label}</label>
      <input id={`cat-${name}`} name={name} className="input" value={form[name]} onChange={change} type={props.type || "text"} maxLength={props.max} placeholder={props.placeholder} />
      <FieldError text={errors[name] || (name === "detailFields" && Object.keys(errors).some((k) => k.startsWith("detailFields")) ? "Use up to 20 fields, 40 letters each" : "")} />
    </div>
  );

  return (
    <form onSubmit={submit} noValidate>
      <div className="form-grid">
        {field("name", "Name *", { max: 40, placeholder: "Resin Art" })}
        {field("emoji", "Emoji", { max: 16, placeholder: "🎁" })}
        {field("sortOrder", "Position (smaller shows first)", { type: "number" })}
        {field("image", "Photo (path or https link)", { max: 300, placeholder: "/images/cake.jpg" })}
        {field("detailFields", "Product details sellers fill in (separate with commas)", { wide: true, placeholder: "Material, Weight, Care Instructions" })}
      </div>
      <div className="btn-row">
        <button type="submit" className="btn btn-primary btn-xs" disabled={busy}>{busy ? "Saving..." : category ? "Save changes" : "Add category"}</button>
        <button type="button" className="btn btn-outline btn-xs" onClick={onClose}>{category ? "Close" : "Cancel"}</button>
      </div>
    </form>
  );
}

function SubCategoryRow({ categoryId, sub, onSaved }) {
  const toast = useToast();
  const [name, setName] = useState(sub.name);
  const [emoji, setEmoji] = useState(sub.emoji);
  const [busy, setBusy] = useState(false);
  const changed = name.trim() !== sub.name || emoji.trim() !== sub.emoji;
  const url = `/categories/${categoryId}/sub-categories/${sub.slug}`;

  const run = async (request, message) => {
    setBusy(true);
    try { await request(); toast(message); onSaved(); }
    catch (err) { toast(getErrorMessage(err), "error"); }
    finally { setBusy(false); }
  };
  const save = () => run(() => api.patch(url, { name: name.trim(), ...(emoji.trim() ? { emoji: emoji.trim() } : {}) }), "Sub category saved");
  const remove = () => { if (window.confirm(`Delete the sub category "${sub.name}"?`)) run(() => api.delete(url), "Sub category deleted"); };

  return (
    <li className="sub-row">
      <input className="input sub-emoji" value={emoji} maxLength="16" onChange={(e) => setEmoji(e.target.value)} aria-label={`Emoji for ${sub.name}`} />
      <input className="input" value={name} maxLength="40" onChange={(e) => setName(e.target.value)} aria-label={`Name for ${sub.name}`} />
      <button type="button" className="btn btn-outline btn-xs" disabled={busy || !changed} onClick={save}>Save</button>
      <button type="button" className="btn btn-outline btn-xs btn-danger" disabled={busy} onClick={remove}>Delete</button>
    </li>
  );
}

function SubCategories({ category, onSaved }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/categories/${category._id}/sub-categories`, { name: name.trim(), ...(emoji.trim() ? { emoji: emoji.trim() } : {}) });
      toast("Sub category added");
      setName("");
      setEmoji("");
      onSaved();
    } catch (err) {
      toast(getFieldErrors(err).name || getErrorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h3>Sub categories</h3>
      <ul className="sub-list">
        {category.subCategories.map((s) => <SubCategoryRow key={`${s.slug}-${s.name}-${s.emoji}`} categoryId={category._id} sub={s} onSaved={onSaved} />)}
      </ul>
      {!category.subCategories.length ? <p className="muted">No sub categories yet.</p> : null}
      <form className="sub-row" onSubmit={add}>
        <input className="input sub-emoji" value={emoji} maxLength="16" placeholder="✨" onChange={(e) => setEmoji(e.target.value)} aria-label="Emoji for the new sub category" />
        <input className="input" value={name} maxLength="40" placeholder="New sub category" onChange={(e) => setName(e.target.value)} aria-label="Name of the new sub category" />
        <button type="submit" className="btn btn-primary btn-xs" disabled={busy || name.trim().length < 2}>Add</button>
      </form>
    </>
  );
}

export default function AdminCategoriesPage() {
  useTitle("Admin · Categories");
  const toast = useToast();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(""); // "new", a category id, or nothing

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/categories");
      setList(data);
      setError("");
      forgetCategories(); // the shop pages load the new list next time
    } catch (err) { setError(getErrorMessage(err, "Could not load categories.")); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const remove = async (c) => {
    if (!window.confirm(`Delete the category "${c.name}" and its sub categories?`)) return;
    try {
      await api.delete(`/categories/${c._id}`);
      toast("Category deleted");
      if (open === c._id) setOpen("");
      load();
    } catch (err) { toast(getErrorMessage(err), "error"); }
  };

  const editing = list && list.find((c) => c._id === open);
  return (
    <>
      <h1>Categories</h1>
      <p className="muted">These show in the ☰ menu, on the home page and in the product filters. A category that still has products can't be deleted.</p>
      <div className="admin-toolbar">
        <button type="button" className="btn btn-primary btn-xs" onClick={() => setOpen("new")}>+ Add category</button>
      </div>
      <ErrorBox message={error} onRetry={load} />
      {!list && !error ? <Loading /> : null}

      {open === "new" ? <div className="admin-card"><h2>New category</h2><CategoryForm key="new" onSaved={load} onClose={() => setOpen("")} /></div> : null}
      {editing ? (
        <div className="admin-card" key={editing._id}>
          <h2>{editing.emoji} {editing.name}</h2>
          <CategoryForm category={editing} onSaved={load} onClose={() => setOpen("")} />
          <SubCategories category={editing} onSaved={load} />
        </div>
      ) : null}

      {list ? (
        <div className="admin-card table-scroll">
          <table className="admin-table">
            <thead><tr><th>Category</th><th>Sub categories</th><th>Live products</th><th>Position</th><th></th></tr></thead>
            <tbody>
              {list.length ? list.map((c) => (
                <tr key={c._id}>
                  <td><strong>{c.emoji} {c.name}</strong><br /><small className="muted">{c.slug}</small></td>
                  <td>{c.subCategories.map((s) => s.name).join(", ") || "-"}</td>
                  <td>{c.productCount}</td>
                  <td>{c.sortOrder}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn btn-outline btn-xs" onClick={() => { setOpen(c._id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button>
                      <button type="button" className="btn btn-outline btn-xs btn-danger" onClick={() => remove(c)}>Delete</button>
                    </div>
                  </td>
                </tr>
              )) : <tr><td colSpan="5" className="empty-row">No categories yet.</td></tr>}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
