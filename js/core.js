/* core.js - Shared foundation (security, storage, auth, cart, wishlist, reviews, best-selling).
   Load order on EVERY page:  data.js -> core.js -> catalog.js -> common.js -> page script
   Is file ke functions har page use karta hai, is liye duplicate helpers kahin aur mat likhna.

   SECURITY NOTE (Phase 1 = frontend only):
   - Passwords PBKDF2 hash ke saath store hote hain, plain text kabhi nahi.
   - Har jagah user ka data esc() se escape hota hai (XSS se bachao).
   - Links aur images safeUrl()/safeImg() se check hote hain.
   - Lekin localStorage browser mein hai, user khud edit kar sakta hai. Asal security Phase 2
     backend (server-side validation, hashed passwords in DB, HTTPS, httpOnly cookies) se aayegi. */

/* ---------- Paths ---------- */
const PATH_NOW = window.location.pathname.replace(/\\/g, "/");
const IN_HTML = PATH_NOW.includes("/html/");
const IN_ADMIN = PATH_NOW.includes("/admin/");
const ROOT = IN_HTML || IN_ADMIN ? "../" : "";
const PAGES = IN_HTML ? "" : IN_ADMIN ? "../html/" : "html/";
const DATA_VERSION = 4;

const ORDER_STATUSES = ["Placed", "Packed", "Shipped", "Delivered"];
const ORDER_FLOW = { Placed: ["Packed", "Cancelled"], Packed: ["Shipped", "Cancelled"], Shipped: ["Delivered"], Delivered: [], Cancelled: [] };
const LIMITS = { name: 60, email: 100, title: 80, description: 1500, note: 200, giftMessage: 300, review: 600, street: 150, label: 30, about: 500, tag: 30 };

/* ---------- Safe storage ---------- */
const Store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      const val = JSON.parse(raw);
      return val === null || val === undefined ? fallback : val;
    } catch (e) {
      return fallback;
    }
  },
  set(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      // QuotaExceededError (aksar bari images ki wajah se)
      if (typeof showToast === "function") showToast("Storage full. Please use smaller images or clear old data.", "error");
      return false;
    }
  },
  remove(key) { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } }
};

/* ---------- Output escaping & sanitising ---------- */
function esc(value) {
  return String(value === null || value === undefined ? "" : value).replace(/[&<>"'`=\/]/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;", "=": "&#61;", "/": "&#47;"
  }[c]));
}
// purane code ke naam bhi kaam karein
const escapeHtml = esc;

function cleanText(value, max) {
  // control characters hatao, trim karo, length limit lagao
  return String(value === null || value === undefined ? "" : value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max || 500);
}

function safeUrl(url) {
  const v = String(url || "").trim();
  if (!v) return "";
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch (e) {
    return "";
  }
}

function safeImg(path) {
  const v = String(path || "").trim();
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v)) return v;
  if (/^images\/[A-Za-z0-9_\-/]+\.(jpe?g|png|webp|gif)$/i.test(v) && !v.includes("..")) return v;
  return "";
}

function imgSrc(path) {
  const v = safeImg(path);
  if (!v) return "";
  return v.startsWith("data:") ? v : ROOT + v;
}

// Sirf apni site ke page par redirect (open-redirect se bachao)
function safeNext(next, fallback) {
  const v = String(next || "");
  return /^[a-z0-9-]+\.html(\?[A-Za-z0-9_=&%.\-]*)?$/i.test(v) ? v : fallback;
}

function slugify(val) {
  return String(val || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/* ---------- Validators (Pakistan specific) ---------- */
const Validate = {
  email(v) { return /^[^\s@<>()[\]\\,;:"]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(String(v || "")) && String(v).length <= LIMITS.email; },
  name(v) { return /^[A-Za-z؀-ۿ][A-Za-z؀-ۿ .'-]{1,59}$/.test(String(v || "").trim()); },
  normalizePhone(v) {
    let d = String(v || "").replace(/[\s-]/g, "");
    if (d.startsWith("+92")) d = "0" + d.slice(3);
    else if (d.startsWith("92") && d.length === 12) d = "0" + d.slice(2);
    return d;
  },
  phone(v) { return /^03[0-9]{9}$/.test(Validate.normalizePhone(v)); },
  normalizeCnic(v) {
    const d = String(v || "").replace(/\D/g, "");
    return d.length === 13 ? `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}` : String(v || "").trim();
  },
  cnic(v) { return /^[1-7][0-9]{4}-[0-9]{7}-[0-9]$/.test(Validate.normalizeCnic(v)); },
  iban(v) {
    const s = String(v || "").replace(/\s/g, "").toUpperCase();
    if (!/^PK[0-9]{2}[A-Z]{4}[0-9]{16}$/.test(s)) return false;
    // ISO 13616 mod-97 checksum
    const re = s.slice(4) + s.slice(0, 4);
    const digits = re.replace(/[A-Z]/g, (ch) => String(ch.charCodeAt(0) - 55));
    let rem = 0;
    for (const ch of digits) rem = (rem * 10 + Number(ch)) % 97;
    return rem === 1;
  },
  ageAtLeast(dateStr, years) {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return false;
    const now = new Date();
    let age = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
    return age >= years && age < 120;
  },
  passwordIssues(pw) {
    const p = String(pw || "");
    const issues = [];
    if (p.length < 8) issues.push("at least 8 characters");
    if (!/[A-Z]/.test(p)) issues.push("one capital letter");
    if (!/[a-z]/.test(p)) issues.push("one small letter");
    if (!/[0-9]/.test(p)) issues.push("one number");
    if (!/[^A-Za-z0-9]/.test(p)) issues.push("one symbol (e.g. @ # !)");
    if (p.length > 64) issues.push("at most 64 characters");
    return issues;
  },
  positiveInt(v, min, max) {
    const n = Number(v);
    return Number.isInteger(n) && n >= min && n <= max;
  }
};

/* ---------- Password hashing (PBKDF2-SHA256, Web Crypto) ---------- */
function randomHex(bytes) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password, saltHex) {
  if (!window.crypto || !crypto.subtle) {
    throw new Error("Secure login needs the site to be opened with VS Code Live Server (http://127.0.0.1) or https.");
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(String(password)), "PBKDF2", false, ["deriveBits"]);
  const salt = new Uint8Array(saltHex.match(/.{2}/g).map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256);
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a, b) {
  const x = String(a || ""), y = String(b || "");
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  return diff === 0;
}

async function makeCredentials(password) {
  const salt = randomHex(16);
  return { salt, passwordHash: await hashPassword(password, salt) };
}

async function verifyPassword(record, password) {
  if (!record || !record.salt || !record.passwordHash) return false;
  return safeEqual(await hashPassword(password, record.salt), record.passwordHash);
}

/* ---------- Login rate limit (5 galat try = 10 minute lock) ---------- */
function loginLockInfo(scope, email) {
  const all = Store.get("loginAttempts", {});
  const rec = all[`${scope}:${String(email).toLowerCase()}`];
  if (rec && rec.lockedUntil && rec.lockedUntil > Date.now()) {
    return { locked: true, minutes: Math.ceil((rec.lockedUntil - Date.now()) / 60000) };
  }
  return { locked: false, minutes: 0 };
}

function recordLoginAttempt(scope, email, success) {
  const all = Store.get("loginAttempts", {});
  const key = `${scope}:${String(email).toLowerCase()}`;
  if (success) {
    delete all[key];
  } else {
    let rec = all[key] || { count: 0 };
    if (rec.lockedUntil && rec.lockedUntil <= Date.now()) rec = { count: 0 };
    rec.count = (rec.count || 0) + 1;
    if (rec.count >= 5) { rec.lockedUntil = Date.now() + 10 * 60 * 1000; rec.count = 0; }
    all[key] = rec;
  }
  Store.set("loginAttempts", all);
}

/* ---------- Users & sessions ---------- */
function getUsers() {
  const list = Store.get("users", null);
  return Array.isArray(list) ? list : JSON.parse(JSON.stringify(USERS));
}
function saveUsers(list) { return Store.set("users", list); }
function findUserByEmail(email) {
  const e = String(email || "").trim().toLowerCase();
  return getUsers().find((u) => String(u.email).toLowerCase() === e) || null;
}
function getUserById(id) { return getUsers().find((u) => u.id === id) || null; }
function updateUser(id, patch) {
  const users = getUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  users[idx] = { ...users[idx], ...patch };
  saveUsers(users);
  return users[idx];
}

// Credentials & secret fields kabhi page tak na jayein
function publicUser(u) {
  if (!u) return null;
  const { passwordHash, salt, password, ...rest } = u;
  return rest;
}

function createSession(user) {
  Store.set("session", { userId: user.id, token: randomHex(16), expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
  Store.remove("currentUser"); // purana insecure key
}

function getCurrentUser() {
  const s = Store.get("session", null);
  if (!s || !s.userId || !s.expiresAt || s.expiresAt < Date.now()) return null;
  const u = getUserById(s.userId);
  if (!u || u.status === "blocked") return null;
  return publicUser(u);
}

function logout() {
  Store.remove("session");
  Store.remove("currentUser");
  window.location.href = ROOT + "index.html";
}

function currentFileWithQuery() {
  return (PATH_NOW.split("/").pop() || "index.html") + window.location.search;
}

function requireLogin() {
  const u = getCurrentUser();
  if (!u) {
    window.location.replace(`${PAGES}login.html?next=${encodeURIComponent(currentFileWithQuery())}`);
    return null;
  }
  return u;
}

/* ---------- Admin session (alag, 30 min idle timeout) ---------- */
function getAdmins() {
  const list = Store.get("admins", null);
  return Array.isArray(list) ? list : JSON.parse(JSON.stringify(ADMINS));
}
function saveAdmins(list) { return Store.set("admins", list); }
function getCurrentAdmin() {
  const s = Store.get("adminSession", null);
  if (!s || !s.adminId || !s.expiresAt || s.expiresAt < Date.now()) { Store.remove("adminSession"); return null; }
  const a = getAdmins().find((x) => x.id === s.adminId);
  if (!a) return null;
  s.expiresAt = Date.now() + 30 * 60 * 1000; // sliding idle timeout
  Store.set("adminSession", s);
  return publicUser(a);
}

/* ---------- Catalog data (LIVE, localStorage first) ---------- */
function getProducts() {
  const list = Store.get("products", null);
  return Array.isArray(list) ? list : JSON.parse(JSON.stringify(PRODUCTS));
}
function saveProducts(list) { return Store.set("products", list); }

function getShops() {
  const list = Store.get("shops", null);
  return Array.isArray(list) ? list : JSON.parse(JSON.stringify(SHOPS));
}
function saveShops(list) { return Store.set("shops", list); }

function getProduct(id) { return getProducts().find((p) => p.id === id) || null; }
function getShop(id) { return getShops().find((s) => s.id === id) || null; }
const getLiveProduct = getProduct;
const getLiveShop = getShop;

/* ---------- Seller subscription ----------
   state: "unpaid" (kabhi pay nahi kiya) | "active" | "grace" (expire, lekin 3 din ki mohlat) | "expired" */
const DAY_MS = 24 * 60 * 60 * 1000;
function subscriptionInfo(shop) {
  if (!shop || !shop.paidUntil) return { state: "unpaid", paidUntil: null, daysLeft: 0 };
  const until = new Date(shop.paidUntil).getTime();
  if (Number.isNaN(until)) return { state: "unpaid", paidUntil: null, daysLeft: 0 };
  const now = Date.now();
  const daysLeft = Math.ceil((until - now) / DAY_MS);
  if (now <= until) return { state: "active", paidUntil: shop.paidUntil, daysLeft };
  if (now <= until + SUBSCRIPTION_GRACE_DAYS * DAY_MS) return { state: "grace", paidUntil: shop.paidUntil, daysLeft };
  return { state: "expired", paidUntil: shop.paidUntil, daysLeft };
}
function getPlan(id) { return SELLER_PLANS.find((p) => p.id === id) || null; }

// Buyers ko shop tab dikhti hai jab admin ne suspend na kiya ho AUR subscription paid ho
function isShopActive(shop) {
  if (!shop || (shop.status || "active") !== "active") return false;
  const st = subscriptionInfo(shop).state;
  return st === "active" || st === "grace";
}

/* ---------- Payments (subscription proofs) ---------- */
function getPayments() {
  const list = Store.get("payments", []);
  return Array.isArray(list) ? list : [];
}
function savePayments(list) { return Store.set("payments", list); }

/* ---------- Notifications + email (Phase 1: email simulate hoti hai, admin "Email outbox" mein dikhti hai) ---------- */
function getAllNotifications() {
  const list = Store.get("notifications", []);
  return Array.isArray(list) ? list : [];
}
function getNotifications(userId) {
  return getAllNotifications().filter((n) => n.userId === userId).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
function unreadNotificationCount(userId) { return getNotifications(userId).filter((n) => !n.read).length; }
function markNotificationsRead(userId) {
  const all = getAllNotifications();
  all.forEach((n) => { if (n.userId === userId) n.read = true; });
  Store.set("notifications", all);
}
function sendEmail(to, subject, body) {
  const logs = Store.get("emailLogs", []);
  const list = Array.isArray(logs) ? logs : [];
  list.unshift({ id: "mail-" + Date.now() + randomHex(2), to: String(to), subject: cleanText(subject, 150), body: cleanText(body, 2000), sentAt: new Date().toISOString() });
  Store.set("emailLogs", list.slice(0, 200));
}
// Dashboard notification + email dono
function notifyUser(userId, title, body, link, withEmail) {
  const all = getAllNotifications();
  all.unshift({ id: "n" + Date.now() + randomHex(3), userId, title: cleanText(title, 120), body: cleanText(body, 600),
    link: safeNext(link, ""), read: false, createdAt: new Date().toISOString() });
  Store.set("notifications", all.slice(0, 500));
  if (withEmail) {
    const u = getUserById(userId);
    if (u && u.email) sendEmail(u.email, title, `${body}\n\n— ${typeof SITE !== "undefined" ? SITE.name : "Whimsy Potli"} team`);
  }
}

// Buyers ko sirf wo products dikhein jo hidden na hon aur shop active ho
function getVisibleProducts() {
  const shops = getShops();
  return getProducts().filter((p) => !p.hidden && isShopActive(shops.find((s) => s.id === p.shopId)));
}
function getVisibleShops() { return getShops().filter(isShopActive); }
function isProductVisible(p) { return Boolean(p) && !p.hidden && isShopActive(getShop(p.shopId)); }

/* ---------- Delivery rules ---------- */
function getDeliveryCharge(shopId, city) {
  const shop = getShop(shopId);
  if (!shop || !shop.deliveryCities) return null;
  const fee = shop.deliveryCities[city];
  return fee === undefined ? null : Number(fee);
}
function canDeliver(product, city) {
  if (!product || !city) return false;
  if (product.isBakingItem && city !== "Lahore") return false;
  return getDeliveryCharge(product.shopId, city) !== null;
}

/* ---------- Orders ---------- */
function getOrders() {
  const list = Store.get("orders", null);
  return Array.isArray(list) ? list : JSON.parse(JSON.stringify(ORDERS));
}
function saveOrders(list) { return Store.set("orders", list); }

// Cancel par stock wapis
function restockOrderItems(order) {
  const products = getProducts();
  (order.items || []).forEach((it) => {
    const p = products.find((x) => x.id === it.productId);
    if (p) p.stock = Number(p.stock || 0) + Number(it.qty || 0);
  });
  saveProducts(products);
}

function formatVariationText(variation) {
  if (!variation || typeof variation !== "object") return "";
  return Object.entries(variation)
    .filter(([, v]) => v !== "" && v !== null && v !== undefined)
    .map(([k, v]) => `${k.charAt(0).toUpperCase() + k.slice(1)}: ${v}`)
    .join(" • ");
}

/* ---------- Cart ---------- */
function getCart() {
  const c = Store.get("cart", []);
  return Array.isArray(c)
    ? c.filter((i) => i && typeof i.productId === "string" && Number.isInteger(Number(i.qty)) && Number(i.qty) > 0)
    : [];
}
function saveCart(list) { return Store.set("cart", list); }
function cartCount() { return getCart().reduce((s, i) => s + Number(i.qty || 0), 0); }

function sameVariation(a, b) {
  const ka = Object.keys(a || {}).sort(), kb = Object.keys(b || {}).sort();
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k]);
}

/* Har jagah se (product page, planner, wishlist) isi ek function se add-to-cart hota hai.
   Stock check poore cart ki qty se hota hai (sab variations mila kar). */
function addToCart(productId, qty, variation, notes) {
  const product = getProduct(productId);
  if (!product || !isProductVisible(product)) return { ok: false, msg: "This product is no longer available." };
  const user = getCurrentUser();
  if (user && user.role !== "buyer") return { ok: false, msg: "Seller accounts cannot buy. Please use a buyer account." };

  const q = Number(qty);
  if (!Number.isInteger(q) || q < 1 || q > 50) return { ok: false, msg: "Please choose a valid quantity." };

  // variation sirf allowed options mein se
  const v = {};
  const vars = product.variations || {};
  ["color", "size"].forEach((key) => {
    const opts = Array.isArray(vars[key]) ? vars[key] : [];
    if (!opts.length) return;
    const chosen = variation && variation[key];
    v[key] = opts.includes(chosen) ? chosen : opts[0];
  });

  const cleanNotes = {};
  if (notes && notes.custom) cleanNotes.custom = cleanText(notes.custom, LIMITS.note);
  if (notes && notes.gift) cleanNotes.gift = cleanText(notes.gift, LIMITS.note);

  const cart = getCart();
  const inCart = cart.filter((c) => c.productId === productId).reduce((s, c) => s + Number(c.qty), 0);
  const stock = Number(product.stock) || 0;
  if (stock <= 0) return { ok: false, msg: `"${product.title}" is out of stock.` };
  if (inCart + q > stock) {
    const left = Math.max(0, stock - inCart);
    return { ok: false, msg: left ? `Only ${left} more can be added (stock limit).` : `You already have all ${stock} in your cart.` };
  }

  const found = cart.find((c) => c.productId === productId && sameVariation(c.variation, v)
    && JSON.stringify(c.notes || {}) === JSON.stringify(cleanNotes));
  if (found) found.qty = Number(found.qty) + q;
  else cart.push({ productId, qty: q, variation: v, notes: cleanNotes, shopId: product.shopId });
  saveCart(cart);
  return { ok: true, msg: `Added ${q} × ${product.title} to your cart.` };
}

/* ---------- Wishlist (login zaroori) ---------- */
function getWishlist() {
  const u = getCurrentUser();
  if (!u) return [];
  const list = Store.get(`wishlist_${u.id}`, []);
  return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
}
function isWishlisted(id) { return getWishlist().includes(id); }
function toggleWishlist(id) {
  const u = getCurrentUser();
  if (!u) return { ok: false, needLogin: true };
  if (u.role !== "buyer") return { ok: false, msg: "Wishlist is for buyer accounts." };
  if (!getProduct(id)) return { ok: false, msg: "Product not found." };
  let list = getWishlist();
  const added = !list.includes(id);
  list = added ? [id, ...list] : list.filter((x) => x !== id);
  Store.set(`wishlist_${u.id}`, list.slice(0, 200));
  return { ok: true, added };
}

/* ---------- Reviews ---------- */
function getAllReviews() {
  const list = Store.get("reviews", null);
  return Array.isArray(list) ? list : JSON.parse(JSON.stringify(SEED_REVIEWS));
}
function saveAllReviews(list) { return Store.set("reviews", list); }
function getReviews(productId) {
  return getAllReviews().filter((r) => r.productId === productId && !r.hidden)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
function getRating(productId) {
  const list = getReviews(productId);
  if (!list.length) return { avg: 0, count: 0 };
  const avg = list.reduce((s, r) => s + Number(r.rating || 0), 0) / list.length;
  return { avg: Math.round(avg * 10) / 10, count: list.length };
}
// Sirf wo buyer review de sakta hai jis ka order Delivered ho (verified purchase)
function hasDeliveredPurchase(userId, productId) {
  return getOrders().some((o) => o.userId === userId && o.status === "Delivered"
    && (o.items || []).some((it) => it.productId === productId));
}
function saveReview(productId, rating, text) {
  const u = getCurrentUser();
  if (!u) return { ok: false, msg: "Please log in to write a review." };
  if (u.role !== "buyer") return { ok: false, msg: "Only buyers can review products." };
  if (!hasDeliveredPurchase(u.id, productId)) return { ok: false, msg: "You can review this item after your order is delivered." };
  const r = Number(rating);
  if (!Number.isInteger(r) || r < 1 || r > 5) return { ok: false, msg: "Please choose 1 to 5 stars." };
  const body = cleanText(text, LIMITS.review);
  if (body.length < 5) return { ok: false, msg: "Please write at least a few words." };
  const all = getAllReviews();
  const existing = all.find((x) => x.productId === productId && x.userId === u.id);
  const now = new Date().toISOString();
  if (existing) Object.assign(existing, { rating: r, text: body, updatedAt: now });
  else all.push({ id: "r" + Date.now() + randomHex(2), productId, userId: u.id, userName: u.name, rating: r, text: body, verified: true, createdAt: now });
  saveAllReviews(all);
  return { ok: true, msg: existing ? "Your review was updated." : "Thank you! Your review is live." };
}

function starsHtml(avg, count) {
  const full = Math.round(Number(avg) || 0);
  const stars = "★★★★★".slice(0, full) + "☆☆☆☆☆".slice(0, 5 - full);
  const label = count === undefined ? `${avg} out of 5` : `${avg} out of 5, ${count} reviews`;
  return `<span class="stars" aria-label="${esc(label)}" title="${esc(label)}">${stars}</span>`;
}

/* ---------- Best selling ---------- */
function getSoldCount(productId) {
  const p = getProduct(productId);
  const base = p ? Number(p.sold || 0) : 0;
  const fromOrders = getOrders().filter((o) => o.status !== "Cancelled")
    .reduce((s, o) => s + (o.items || []).filter((i) => i.productId === productId).reduce((a, i) => a + Number(i.qty || 0), 0), 0);
  return base + fromOrders;
}
function getBestSellers(limit) {
  return getVisibleProducts()
    .map((p) => ({ p, sold: getSoldCount(p.id) }))
    .sort((a, b) => b.sold - a.sold)
    .slice(0, limit || 8)
    .map((x) => x.p);
}

/* ---------- Recommendations ("You may also like") ---------- */
function getSimilarProducts(product, limit) {
  if (!product) return [];
  const tags = new Set(product.tags || []);
  return getVisibleProducts()
    .filter((p) => p.id !== product.id)
    .map((p) => {
      let score = 0;
      if (p.category === product.category) score += 4;
      (p.tags || []).forEach((t) => { if (tags.has(t)) score += 2; });
      score += getRating(p.id).avg * 0.3;
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit || 4)
    .map((x) => x.p);
}

/* ---------- Shared product card ---------- */
const CATEGORY_LABELS = { crochet: "Crochet", candles: "Scented Candles", cakes: "Cakes", paintings: "Paintings", "pipe-cleaners": "Pipe Cleaners", "gift-baskets": "Gift Baskets" };
function categoryLabel(cat) { return CATEGORY_LABELS[cat] || String(cat || "Handmade"); }
function categoryEmoji(cat) { return (typeof CATEGORY_EMOJI !== "undefined" && CATEGORY_EMOJI[cat]) || "🎁"; }

function productCardHtml(p, opts) {
  const o = opts || {};
  const shop = getShop(p.shopId);
  const emoji = categoryEmoji(p.category);
  const src = imgSrc((p.images || [])[0]);
  const rating = getRating(p.id);
  const wished = isWishlisted(p.id);
  const href = `${PAGES}product.html?id=${encodeURIComponent(p.id)}`;
  const stock = Number(p.stock) || 0;
  return `
    <article class="product-card wp-card">
      <button type="button" class="wish-btn ${wished ? "is-on" : ""}" data-wish="${esc(p.id)}" aria-pressed="${wished}" aria-label="${wished ? "Remove from" : "Add to"} wishlist">${wished ? "♥" : "♡"}</button>
      ${o.badge ? `<span class="wp-card-badge">${esc(o.badge)}</span>` : ""}
      <a href="${href}" class="p2-card-link">
        <div class="p2-thumb-wrap">
          ${src ? `<img src="${esc(src)}" alt="${esc(p.title)}" class="p2-thumb-img" loading="lazy" data-fallback="${esc(emoji)}" data-fallback-class="p2-emoji-fallback">` : `<span class="p2-emoji-fallback">${emoji}</span>`}
        </div>
        <h3 class="p2-card-title">${esc(p.title)}</h3>
        <div class="p2-card-meta">${emoji} ${esc(categoryLabel(p.category))}</div>
        <div class="p2-card-seller">by ${esc(shop ? shop.name : "Maker Shop")}</div>
        <div class="wp-card-rating">${rating.count ? `${starsHtml(rating.avg, rating.count)} <small>(${rating.count})</small>` : `<small class="muted">No reviews yet</small>`}
          ${o.showSold ? `<small class="wp-sold">· ${getSoldCount(p.id)} sold</small>` : ""}</div>
        <div class="p2-card-footer-row">
          <div class="p2-card-price">${formatPKR(p.price)}</div>
          <span class="badge-stock ${stock ? "" : "is-out"}">${stock ? (stock <= 3 ? `Only ${stock} left` : "In stock") : "Out of stock"}</span>
        </div>
      </a>
      ${o.extraActions || ""}
    </article>`;
}

/* ---------- Image upload (validate + compress, taake localStorage full na ho) ---------- */
function compressImage(file, maxSide, quality) {
  return new Promise((resolve, reject) => {
    if (!file) { reject(new Error("No file selected.")); return; }
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { reject(new Error("Only JPG, PNG or WEBP images are allowed.")); return; }
    if (file.size > 5 * 1024 * 1024) { reject(new Error("Image must be smaller than 5 MB.")); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("This file is not a valid image."));
      img.onload = () => {
        const scale = Math.min(1, (maxSide || 800) / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        // canvas se dobara banane par image ka metadata / hidden data bhi saaf ho jata hai
        resolve(canvas.toDataURL("image/jpeg", quality || 0.72));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function maskCnic(cnic) {
  const v = Validate.normalizeCnic(cnic);
  return v.length === 15 ? `${v.slice(0, 5)}-XXXXX${v.slice(11, 13)}-${v.slice(14)}` : "Hidden";
}

/* ---------- Toast ---------- */
function showToast(msg, type) {
  let wrap = document.getElementById("wpToastWrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.id = "wpToastWrap";
    wrap.className = "wp-toast-wrap";
    wrap.setAttribute("role", "status");
    wrap.setAttribute("aria-live", "polite");
    document.body.appendChild(wrap);
  }
  const t = document.createElement("div");
  t.className = `wp-toast ${type === "error" ? "is-error" : "is-ok"}`;
  t.textContent = msg;
  wrap.appendChild(t);
  setTimeout(() => t.classList.add("hide"), 3200);
  setTimeout(() => t.remove(), 3800);
}

/* ---------- Global handlers ---------- */
// Toota hua image -> emoji (inline onerror ki zaroorat nahi)
document.addEventListener("error", (e) => {
  const t = e.target;
  if (t && t.tagName === "IMG" && t.dataset && t.dataset.fallback !== undefined) {
    const span = document.createElement("span");
    span.className = t.dataset.fallbackClass || "img-fallback";
    span.textContent = t.dataset.fallback || "🎁";
    t.replaceWith(span);
  }
}, true);

// Wishlist heart har page par
document.addEventListener("click", (e) => {
  const btn = e.target.closest && e.target.closest("[data-wish]");
  if (!btn) return;
  e.preventDefault();
  const res = toggleWishlist(btn.getAttribute("data-wish"));
  if (res.needLogin) {
    showToast("Please log in to save items to your wishlist.", "error");
    setTimeout(() => { window.location.href = `${PAGES}login.html?next=${encodeURIComponent(currentFileWithQuery())}`; }, 900);
    return;
  }
  if (!res.ok) { showToast(res.msg, "error"); return; }
  document.querySelectorAll(`[data-wish="${CSS.escape(btn.getAttribute("data-wish"))}"]`).forEach((b) => {
    b.classList.toggle("is-on", res.added);
    b.setAttribute("aria-pressed", String(res.added));
    b.textContent = b.dataset.wishLabel ? (res.added ? "♥ Saved" : "♡ Save to wishlist") : (res.added ? "♥" : "♡");
  });
  showToast(res.added ? "Saved to your wishlist ♥" : "Removed from wishlist");
  if (typeof renderNavbar === "function") renderNavbar();
  document.dispatchEvent(new CustomEvent("wishlist:changed"));
});

/* ---------- One-time data migration (purana localStorage data safe banao) ---------- */
(function migrateData() {
  if (Store.get("dataVersion", 0) >= DATA_VERSION) return;
  const users = Store.get("users", null);
  if (Array.isArray(users)) {
    const seedById = Object.fromEntries(USERS.map((u) => [u.id, u]));
    const migrated = users.map((u) => {
      if (seedById[u.id]) return { ...seedById[u.id], addresses: u.addresses && u.addresses.length ? u.addresses : seedById[u.id].addresses };
      const copy = { ...u, status: u.status || "active" };
      if (copy.password) { copy.legacyPassword = copy.password; delete copy.password; } // login par hash ho jayega
      if (copy.role === "seller" && !copy.sellerStatus) copy.sellerStatus = copy.shopId ? "approved" : "pending";
      return copy;
    });
    USERS.forEach((s) => { if (!migrated.some((u) => u.id === s.id)) migrated.push(s); });
    saveUsers(migrated);
  }
  // v4: subscription. Purani stored shops ko seed ki paidUntil do, baaki active shops ko 30 din ki mohlat
  const shops = Store.get("shops", null);
  if (Array.isArray(shops)) {
    const seed = Object.fromEntries(SHOPS.map((x) => [x.id, x]));
    shops.forEach((sh) => {
      if (!sh.paidUntil) sh.paidUntil = seed[sh.id] ? seed[sh.id].paidUntil : new Date(Date.now() + 30 * DAY_MS).toISOString();
      if (!sh.status) sh.status = "active";
    });
    saveShops(shops);
  }
  Store.remove("currentUser");
  Store.set("dataVersion", DATA_VERSION);
})();
