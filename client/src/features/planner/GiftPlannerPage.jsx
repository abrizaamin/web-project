/* GiftPlannerPage.jsx - /gift-planner  Questions -> suggested basket -> cart
   Legacy: old/html/gift-planner.html, gift-results.html and old/js/planner.js.  The picking happens on the server (/api/planner). */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { getErrorMessage, getFieldErrors } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { Loading, formatPKR, useTitle } from "../../components/Feedback.jsx";
import { Page } from "../../components/Layout.jsx";
import { useToast } from "../../components/Toast.jsx";
import { ProductImage } from "../catalog/ProductCard.jsx";
import { useCategories } from "../catalog/useCategories.js";
import { useCart } from "../orders/CartContext.jsx";
import "./planner.css";

const CITIES = ["Lahore", "Karachi", "Islamabad", "Faisalabad", "Multan"];
const OCCASIONS = ["Birthday", "Anniversary", "Eid", "Wedding", "Thank you"];
const RECIPIENTS = ["Mother", "Friend", "Sister", "Husband / Wife", "Colleague"];
const START = { budget: "", city: "Lahore", occasion: "Birthday", recipient: "Mother", ideas: "" };

/* The plan is kept until the tab closes, so opening a product and coming back doesn't lose it.
   Only ids are saved: prices and stock are always loaded fresh. */
const KEY = "wp_gift_plan_v1";
function readPlan() {
  try {
    const p = JSON.parse(sessionStorage.getItem(KEY) || "null");
    return p && p.answers && Array.isArray(p.ids) && Array.isArray(p.seen) ? p : null;
  } catch { return null; }
}
function writePlan(plan) {
  try {
    if (plan) sessionStorage.setItem(KEY, JSON.stringify({ answers: plan.answers, ids: plan.items.map((p) => p._id), seen: plan.seen, note: plan.note || "", ai: Boolean(plan.ai), reasons: Object.fromEntries(plan.items.filter((p) => p.aiReason).map((p) => [p._id, p.aiReason])) }));
    else sessionStorage.removeItem(KEY);
  } catch { /* private window: the plan just isn't remembered */ }
}

/* Color and size for the cart: an option the buyer wrote about ("she loves pink"), otherwise the first one */
function pickOptions(product, ideas) {
  const text = String(ideas || "").toLowerCase();
  return Object.fromEntries((product.variations || []).filter((v) => v.options && v.options.length)
    .map((v) => [v.name, v.options.find((o) => text.includes(o.toLowerCase())) || v.options[0]]));
}

function PlannerForm({ first, onPlan }) {
  const [form, setForm] = useState(first);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const budget = Math.floor(Number(form.budget));
    if (!(budget >= 300 && budget <= 500000)) { setError("Please enter a budget between Rs 300 and Rs 500,000."); return; }
    setError("");
    setBusy(true);
    const answers = { ...form, budget, ideas: form.ideas.trim() };
    try {
      const { data } = await api.post("/planner", answers);
      onPlan({ answers, items: data.items, note: data.note || "", ai: Boolean(data.ai), seen: data.items.map((p) => p._id) });
      window.scrollTo(0, 0);
    } catch (err) {
      setError(Object.values(getFieldErrors(err))[0] || getErrorMessage(err));
      setBusy(false);
    }
  };

  const select = (name, label, options) => (
    <div>
      <label htmlFor={`plan-${name}`}>{label}</label>
      <select id={`plan-${name}`} name={name} value={form[name]} onChange={change}>{options.map((o) => <option key={o}>{o}</option>)}</select>
      {name === "city" ? <p className="hint">Cakes and baked items are delivered in Lahore only.</p> : null}
    </div>
  );

  return (
    <main className="planner-wrap">
      <div className="planner-intro">
        <p className="hand">can't decide what to gift?</p>
        <h1>Let us build the basket</h1>
        <p>Share your budget and a few ideas. We will pick handmade items from different shops and put them together for you.</p>
      </div>
      <form className="planner-card" onSubmit={submit} noValidate>
        <div className="planner-grid">
          <div>
            <label htmlFor="plan-budget">Budget (PKR)</label>
            <input type="number" id="plan-budget" name="budget" min="300" max="500000" step="100" placeholder="e.g. 5000" value={form.budget} onChange={change} />
          </div>
          {select("city", "Delivery city", CITIES)}
          {select("occasion", "Occasion", OCCASIONS)}
          {select("recipient", "Who is it for?", RECIPIENTS)}
          <div className="full">
            <label htmlFor="plan-ideas">Ideas and preferences (optional)</label>
            <textarea id="plan-ideas" name="ideas" maxLength="300" value={form.ideas} onChange={change} placeholder="She loves pink, vanilla scents and cute little things..." />
          </div>
        </div>
        <button type="submit" className="btn-plan" disabled={busy}>{busy ? "Picking gifts..." : "Plan my gift"}</button>
        <p className="planner-error" role="alert">{error}</p>
      </form>
    </main>
  );
}

function PlannerResults({ plan, setPlan, onEdit }) {
  const { answers, items, seen } = plan;
  const { user } = useAuth();
  const { items: cart, addItem } = useCart();
  const { categoryOf } = useCategories();
  const toast = useToast();
  const [swapping, setSwapping] = useState("");

  const canBuy = !user || user.role === "buyer";
  const inCart = (id) => cart.some((c) => c.productId === id);
  const total = items.reduce((sum, p) => sum + p.price, 0);
  const waiting = items.filter((p) => !inCart(p._id));

  const add = (p) => addItem(p._id, 1, pickOptions(p, answers.ideas), {}, p.shop._id);
  const addAll = () => {
    waiting.forEach(add);
    toast(`${waiting.length} item${waiting.length === 1 ? "" : "s"} added to your cart.`);
  };

  const swap = async (old) => {
    setSwapping(old._id);
    try {
      const { data } = await api.post("/planner/swap", { ...answers, keep: items.filter((p) => p !== old).map((p) => p._id), seen });
      setPlan({ ...plan, items: items.map((p) => (p === old ? data.item : p)), seen: [...seen, data.item._id] });
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSwapping("");
    }
  };

  return (
    <main className="planner-wrap is-wide">
      <div className="results-head">
        <h1>Your suggested gift basket</h1>
        <p className="results-meta">{answers.occasion} gift for {answers.recipient.toLowerCase()} in {answers.city}, budget {formatPKR(answers.budget)}</p>
        {plan.ai && plan.note ? <p className="ai-note"><span className="ai-badge">✨ AI pick</span> {plan.note}</p> : null}
      </div>

      {!items.length ? (
        <div className="empty-plan">
          <h2>Nothing fits that budget yet</h2>
          <p>Try a higher budget or a different city. Cakes are delivered in Lahore only.</p>
          <button type="button" className="btn-again" onClick={onEdit}>Change my answers</button>
        </div>
      ) : (
        <>
          <div className="gift-grid">
            {items.map((p) => {
              const options = Object.values(pickOptions(p, answers.ideas)).join(", ");
              return (
                <article className="gift-card" key={p._id}>
                  <Link to={`/product/${p._id}`} className="gift-img" tabIndex={-1} aria-hidden="true">
                    <ProductImage src={p.images && p.images[0]} alt="" emoji={categoryOf(p.category).emoji} className="" fallbackClass="" />
                  </Link>
                  <h3><Link to={`/product/${p._id}`}>{p.title}</Link></h3>
                  <p className="gift-shop">by {p.shop.name}</p>
                  {options ? <p className="gift-shop">{options}</p> : null}
                  {p.aiReason ? <p className="ai-reason">✨ {p.aiReason}</p> : null}
                  <p className="gift-price">{formatPKR(p.price)}</p>
                  <div className="gift-buttons">
                    <button type="button" className="btn-swap" disabled={Boolean(swapping)} onClick={() => swap(p)}>{swapping === p._id ? "Finding..." : "Swap item"}</button>
                    {canBuy ? <button type="button" className="btn-swap" disabled={inCart(p._id)} onClick={() => toast(add(p).msg)}>{inCart(p._id) ? "✓ In cart" : "Add to cart"}</button> : null}
                  </div>
                </article>
              );
            })}
          </div>
          <div className="summary-bar">
            <div className="nums">
              <div><span>Basket total</span><strong>{formatPKR(total)}</strong></div>
              <div><span>Budget left</span><strong>{formatPKR(answers.budget - total)}</strong></div>
            </div>
            <div className="actions">
              <button type="button" className="btn-again" onClick={onEdit}>Change answers</button>
              {!canBuy ? <span className="muted">Use a buyer account to order.</span>
                : waiting.length ? <button type="button" className="btn-addall" onClick={addAll}>Add all to cart</button>
                  : <Link className="btn-addall" to="/cart">Go to cart →</Link>}
            </div>
          </div>
          <p className="muted planner-note">Delivery is added at checkout. To choose another color or size, open the product.</p>
        </>
      )}
    </main>
  );
}

export default function GiftPlannerPage() {
  useTitle("Gift Planner");
  const { user, loading } = useAuth();
  const [saved] = useState(readPlan);
  const [plan, setPlanState] = useState(null);           // { answers, items, seen }
  const [editing, setEditing] = useState(null);          // answers to show in the form again
  const [restoring, setRestoring] = useState(Boolean(saved));

  const setPlan = (next) => { setPlanState(next); writePlan(next); };

  // Came back from a product page: load the same basket again. Anything that is gone now is left out.
  useEffect(() => {
    if (!saved) return undefined;
    let alive = true;
    Promise.all(saved.ids.map((id) => api.get(`/products/${id}`).then((r) => r.data).catch(() => null))).then((list) => {
      if (!alive) return;
      const reasons = saved.reasons || {};
      const items = list.filter((p) => p && p.stock > 0).map((p) => (reasons[p._id] ? { ...p, aiReason: reasons[p._id] } : p));
      if (items.length) setPlanState({ answers: saved.answers, items, seen: saved.seen, note: saved.note || "", ai: Boolean(saved.ai) });
      else setEditing(saved.answers);
      setRestoring(false);
    });
    return () => { alive = false; };
  }, [saved]);

  if (loading || restoring) return <Loading />;

  const home = ((user && user.addresses) || []).find((a) => a.isDefault) || {};
  const first = editing || { ...START, city: CITIES.includes(home.city) ? home.city : START.city };
  return (
    <Page scope="pg-planner">
      {plan
        ? <PlannerResults plan={plan} setPlan={setPlan} onEdit={() => { setEditing({ ...plan.answers, budget: String(plan.answers.budget) }); setPlan(null); window.scrollTo(0, 0); }} />
        : <PlannerForm first={first} onPlan={setPlan} />}
    </Page>
  );
}
