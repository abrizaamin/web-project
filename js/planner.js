/* planner.js - AI Gift Planner, Phase 1 (rule-based). Real AI Phase 3 mein.
   FIXES (add to cart):
   - Live products/stock use hote hain (pehle purana PRODUCTS constant tha)
   - Plan mein sirf product IDs save hote hain, price hamesha live
   - Seller ke products jin mein variations nahi, un par crash nahi
   - Stock limit check + har item ka alag "Add to cart" + "Go to cart"
   - Double click se duplicate nahi */

const OCCASION_WORDS = { Birthday: ["birthday", "party", "cake"], Anniversary: ["anniversary", "romantic", "rose"], Eid: ["eid", "festive", "sweet"], Wedding: ["romantic", "decor", "flowers"], "Thank you": ["thank", "small", "sweet"] };
const RECIPIENT_WORDS = { Mother: ["mother", "cozy", "flowers"], Friend: ["friend", "cute"], Sister: ["sister", "cute", "pink"], "Husband / Wife": ["romantic", "anniversary"], Colleague: ["colleague", "small", "stationery"] };

function plannerAllowed(city) {
  return getVisibleProducts().filter((p) => Number(p.stock) > 0 && canDeliver(p, city));
}

function plannerKeywords(plan) {
  const typed = String(plan.prefs || "").toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2).slice(0, 30);
  return [...typed, ...(OCCASION_WORDS[plan.occasion] || []), ...(RECIPIENT_WORDS[plan.recipient] || [])];
}

// Random sirf ek dafa per product (seed), taake sort stable rahe
function plannerScore(p, words, seed) {
  const text = `${p.title} ${p.description} ${p.category}`.toLowerCase();
  const tags = p.tags || [];
  let s = 0;
  words.forEach((w) => { if (tags.includes(w)) s += 3; else if (text.includes(w)) s += 1.5; });
  s += getRating(p.id).avg * 0.2;
  const h = Array.from(p.id + seed).reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1000, 7);
  return s + (h / 1000) * 0.8;
}

function liveItems(plan) {
  return (plan.itemIds || []).map(getProduct).filter((p) => p && isProductVisible(p));
}
function planTotal(items) { return items.reduce((s, p) => s + Number(p.price), 0); }

function generateGiftPlan(input) {
  const plan = { ...input, seed: randomHex(4), itemIds: [] };
  const words = plannerKeywords(plan);
  const ranked = plannerAllowed(plan.city).map((p) => ({ p, s: plannerScore(p, words, plan.seed) })).sort((a, b) => b.s - a.s).map((x) => x.p);
  const used = new Set();
  let total = 0;
  for (const p of ranked) { // pehle har category se ek (variety)
    if (plan.itemIds.length >= 4) break;
    if (!used.has(p.category) && total + p.price <= plan.budget) { plan.itemIds.push(p.id); used.add(p.category); total += p.price; }
  }
  for (const p of ranked) { // phir bacha hua budget
    if (plan.itemIds.length >= 4) break;
    if (!plan.itemIds.includes(p.id) && total + p.price <= plan.budget) { plan.itemIds.push(p.id); total += p.price; }
  }
  return plan;
}

function loadPlan() {
  const plan = Store.get("giftPlan", null);
  if (!plan || !Array.isArray(plan.itemIds) || !CITIES.includes(plan.city) || !Number.isFinite(Number(plan.budget))) return null;
  return plan;
}

function swapItem(index) {
  const plan = loadPlan();
  if (!plan) return;
  const items = liveItems(plan);
  const old = items[index];
  if (!old) return;
  const room = plan.budget - (planTotal(items) - old.price);
  const words = plannerKeywords(plan);
  const options = plannerAllowed(plan.city)
    .filter((p) => !plan.itemIds.includes(p.id) && p.price <= room)
    .sort((a, b) => plannerScore(b, words, plan.seed) - plannerScore(a, words, plan.seed));
  if (!options.length) { showToast("No other item fits your budget for this spot.", "error"); return; }
  const pick = options[Math.floor(Math.random() * Math.min(3, options.length))];
  plan.itemIds[plan.itemIds.indexOf(old.id)] = pick.id;
  Store.set("giftPlan", plan);
  renderResults();
}

// "In cart" hamesha asli cart se check hota hai (agar user cart se hata de to button wapis aa jata hai)
function inCart(id) { return getCart().some((c) => c.productId === id); }

function addPlanItem(id, silent) {
  const res = addToCart(id, 1, {}, {});
  if (!silent) showToast(res.msg, res.ok ? "" : "error");
  return res;
}

function addAllToCart() {
  const plan = loadPlan();
  if (!plan) return;
  const pending = liveItems(plan).filter((p) => !inCart(p.id));
  if (!pending.length) { showToast("All basket items are already in your cart."); return; }
  const fails = [];
  pending.forEach((p) => { const r = addPlanItem(p.id, true); if (!r.ok) fails.push(`${p.title}: ${r.msg}`); });
  renderNavbar();
  const ok = pending.length - fails.length;
  if (ok) showToast(`${ok} item(s) added to your cart. Delivery is added at checkout.`);
  if (fails.length) showToast(fails[0], "error");
  renderResults();
}

function renderResults() {
  const root = document.getElementById("results");
  const plan = loadPlan();
  if (!plan) {
    root.innerHTML = `<div class="empty-plan"><h2>No plan yet</h2><p>Tell us your budget and ideas first.</p><a class="btn-again" href="gift-planner.html">Plan a gift</a></div>`;
    return;
  }
  document.getElementById("planMeta").textContent =
    `${plan.occasion} gift for ${String(plan.recipient).toLowerCase()} in ${plan.city}, budget ${formatPKR(plan.budget)}`;

  const items = liveItems(plan);
  if (!items.length) {
    root.innerHTML = `<div class="empty-plan"><h2>Nothing fits that budget yet</h2>
      <p>Try a higher budget or a different city. Cakes are delivered in Lahore only.</p>
      <a class="btn-again" href="gift-planner.html">Change my answers</a></div>`;
    return;
  }

  const user = getCurrentUser();
  const canBuy = !user || user.role === "buyer";
  const total = planTotal(items);
  const allAdded = items.every((p) => inCart(p.id));
  root.innerHTML = `
    <div class="gift-grid">${items.map((p, i) => {
      const src = imgSrc((p.images || [])[0]);
      const emoji = categoryEmoji(p.category);
      const added = inCart(p.id);
      const shop = getShop(p.shopId);
      return `
      <article class="gift-card">
        <a href="product.html?id=${encodeURIComponent(p.id)}" class="gift-img" aria-label="${esc(p.title)}">${src ? `<img src="${esc(src)}" alt="" data-fallback="${esc(emoji)}">` : emoji}</a>
        <h3><a href="product.html?id=${encodeURIComponent(p.id)}" style="color:inherit;text-decoration:none;">${esc(p.title)}</a></h3>
        <p class="gift-shop">by ${esc(shop ? shop.name : "Maker")}</p>
        <p class="gift-price">${formatPKR(p.price)}</p>
        <div style="display:flex;gap:.4rem;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="btn-swap" data-swap="${i}">Swap item</button>
          ${canBuy ? `<button type="button" class="btn-swap" data-add="${esc(p.id)}" ${added ? "disabled" : ""}>${added ? "✓ In cart" : "Add to cart"}</button>` : ""}
        </div>
      </article>`;
    }).join("")}
    </div>
    <div class="summary-bar">
      <div class="nums">
        <div><span>Basket total</span><strong>${formatPKR(total)}</strong></div>
        <div><span>Budget left</span><strong>${formatPKR(plan.budget - total)}</strong></div>
      </div>
      <div class="actions">
        <a class="btn-again" href="gift-planner.html">Start over</a>
        ${canBuy ? (allAdded
          ? `<a class="btn-addall" href="cart.html" style="text-decoration:none;">Go to cart →</a>`
          : `<button type="button" class="btn-addall" id="addAll">Add all to cart</button>`) : `<span class="muted">Log in as a buyer to order.</span>`}
      </div>
    </div>
    ${items.some((p) => inCart(p.id)) && !allAdded ? `<p style="text-align:center;margin-top:.8rem;"><a href="cart.html" style="font-weight:800;">Go to cart (${cartCount()} items) →</a></p>` : ""}
    <p class="muted" style="text-align:center;margin-top:.6rem;font-size:.9rem;">Default colour/size is chosen for each item. You can pick a different option on the product page.</p>`;

  root.querySelectorAll("[data-swap]").forEach((b) => b.addEventListener("click", () => swapItem(Number(b.dataset.swap))));
  root.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => {
    b.disabled = true;
    const r = addPlanItem(b.getAttribute("data-add"));
    renderNavbar();
    if (!r.ok) b.disabled = false;
    renderResults();
  }));
  const addAll = document.getElementById("addAll");
  if (addAll) addAll.addEventListener("click", () => { addAll.disabled = true; addAllToCart(); });
}

/* Form page */
const plannerForm = document.getElementById("plannerForm");
if (plannerForm) {
  document.getElementById("city").innerHTML = CITIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  const me = getCurrentUser();
  if (me && me.addresses && me.addresses[0] && CITIES.includes(me.addresses[0].city)) document.getElementById("city").value = me.addresses[0].city;
  document.getElementById("prefs").maxLength = 300;
  document.getElementById("budget").max = 500000;
  plannerForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const budget = Math.floor(Number(document.getElementById("budget").value));
    const err = document.getElementById("plannerError");
    const city = document.getElementById("city").value;
    const occasion = document.getElementById("occasion").value;
    const recipient = document.getElementById("recipient").value;
    if (!budget || budget < 300 || budget > 500000) { err.textContent = "Please enter a budget between Rs 300 and Rs 500,000."; return; }
    if (!CITIES.includes(city) || !OCCASION_WORDS[occasion] || !RECIPIENT_WORDS[recipient]) { err.textContent = "Please choose from the given options."; return; }
    const plan = generateGiftPlan({ budget, city, occasion, recipient, prefs: cleanText(document.getElementById("prefs").value, 300) });
    Store.set("giftPlan", plan);
    window.location.href = "gift-results.html";
  });
}

/* Results page */
if (document.getElementById("results")) renderResults();
