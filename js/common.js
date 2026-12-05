/* common.js - navbar, footer, splash, back button (Member 1)
   ROOT / PAGES / IN_HTML ab core.js mein hain. */

// Naam, tagline aur logo sirf yahan badlein
const SITE = {
  name: "Whimsy Potli",
  tagline: "handmade with love",
  country: "Pakistan",
  logo: "images/logo.png"
};
const LOGO_SRC = ROOT + SITE.logo;

/* ---------- Splash screen ---------- */
function showSplash() {
  try {
    if (sessionStorage.getItem("splashShown")) return;
    sessionStorage.setItem("splashShown", "1");
  } catch (e) { return; }

  const s = document.createElement("div");
  s.id = "splash";
  s.innerHTML = `
    <div class="splash-inner">
      <img class="splash-logo" src="${esc(LOGO_SRC)}" alt="" data-fallback="">
      <h1 class="splash-name">${esc(SITE.name)}</h1>
      <p class="splash-tag">${esc(SITE.tagline)}</p>
    </div>`;
  document.body.appendChild(s);
  document.body.classList.add("no-scroll");

  const close = () => {
    s.classList.add("hide");
    document.body.classList.remove("no-scroll");
    setTimeout(() => s.remove(), 700);
  };
  setTimeout(close, 2200);
  s.addEventListener("click", close);
}

function setFavicon() {
  const link = document.createElement("link");
  link.rel = "icon";
  link.href = LOGO_SRC;
  document.head.appendChild(link);
}

/* ---------- Navbar ---------- */
function renderNavbar() {
  const el = document.getElementById("navbar");
  if (!el) return;
  const user = getCurrentUser();
  const count = cartCount();
  const wishCount = getWishlist().length;
  const unread = user ? unreadNotificationCount(user.id) : 0;
  const first = user ? esc(String(user.name || "Account").split(" ")[0]) : "";
  const isBuyerOrGuest = !user || user.role === "buyer";

  let accountLinks;
  if (!user) {
    accountLinks = `<a href="${PAGES}login.html">Login</a><a href="${PAGES}signup.html">Sign up</a>`;
  } else if (user.role === "seller") {
    accountLinks = `<a href="${PAGES}dashboard.html">Seller Studio</a><a href="#" data-logout>Logout (${first})</a>`;
  } else {
    accountLinks = `<a href="${PAGES}orders.html">My Orders</a><a href="${PAGES}profile.html">${first}</a><a href="#" data-logout>Logout</a>`;
  }

  el.innerHTML = `
    <nav class="navbar">
      <div class="nav-left">
        <button class="drawer-btn" type="button" id="drawerOpen" aria-label="Open categories menu" aria-controls="siteDrawer" aria-expanded="false">
          <span class="burger" aria-hidden="true"><i></i><i></i><i></i></span><span class="drawer-btn-label">Categories</span>
        </button>
        <a href="${ROOT}index.html" class="logo">
          <img class="logo-img" src="${esc(LOGO_SRC)}" alt="" data-fallback="">
          <span class="logo-text">${esc(SITE.name)}<small>${esc(SITE.tagline)}</small></span>
        </a>
      </div>
      <div class="nav-links" id="navLinks">
        <a href="${PAGES}featured-products.html">Shop</a>
        <a href="${PAGES}featured-shops.html">Makers</a>
        <a href="${PAGES}gift-planner.html" class="nav-ai">Gift Planner</a>
        ${isBuyerOrGuest ? `<a href="${PAGES}wishlist.html" aria-label="Wishlist, ${wishCount} items">♡ ${wishCount}</a>` : ""}
        ${user ? `<a href="${PAGES}notifications.html" class="nav-bell" aria-label="Notifications, ${unread} unread">🔔${unread ? `<span class="nav-dot">${unread > 9 ? "9+" : unread}</span>` : ""}</a>` : ""}
        ${isBuyerOrGuest ? `<a href="${PAGES}cart.html" class="nav-cart" aria-label="Cart, ${count} items">Cart (${count})</a>` : ""}
        ${accountLinks}
      </div>
      <div class="nav-mobile-icons">
        ${user ? `<a href="${PAGES}notifications.html" class="nav-bell" aria-label="Notifications, ${unread} unread">🔔${unread ? `<span class="nav-dot">${unread > 9 ? "9+" : unread}</span>` : ""}</a>` : ""}
        ${isBuyerOrGuest ? `<a href="${PAGES}cart.html" class="nav-cart-mini" aria-label="Cart, ${count} items">🛍️<span class="nav-dot">${count}</span></a>` : ""}
      </div>
    </nav>`;

  renderDrawer(user, accountLinks, isBuyerOrGuest, wishCount, count);
  document.querySelectorAll("[data-logout]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); logout(); }));
}

/* ---------- Side drawer (☰): categories + links ---------- */
function renderDrawer(user, accountLinks, isBuyerOrGuest, wishCount, count) {
  let drawer = document.getElementById("siteDrawer");
  if (!drawer) {
    drawer = document.createElement("div");
    drawer.id = "siteDrawer";
    drawer.className = "site-drawer";
    drawer.setAttribute("aria-hidden", "true");
    document.body.appendChild(drawer);
  }
  const products = getVisibleProducts();
  const catHtml = CATEGORIES.map((c) => {
    const n = products.filter((p) => p.category === c).length;
    const subs = typeof CatalogDemo !== "undefined" ? CatalogDemo.getSubcategoriesForCategory(c) : [];
    const base = `${PAGES}featured-products.html?category=${encodeURIComponent(c)}`;
    if (!subs.length) return `<li><a class="drawer-cat" href="${base}"><span>${esc(categoryEmoji(c))} ${esc(categoryLabel(c))}</span><small>${n}</small></a></li>`;
    return `<li><details>
      <summary class="drawer-cat"><span>${esc(categoryEmoji(c))} ${esc(categoryLabel(c))}</span><small>${n}</small></summary>
      <ul class="drawer-subs">
        <li><a href="${base}">All ${esc(categoryLabel(c))}</a></li>
        ${subs.map((s) => `<li><a href="${base}&sub=${encodeURIComponent(s.id)}">${esc(s.emoji)} ${esc(s.name)}</a></li>`).join("")}
      </ul></details></li>`;
  }).join("");

  drawer.innerHTML = `
    <div class="drawer-overlay" data-drawer-close></div>
    <aside class="drawer-panel" role="dialog" aria-modal="true" aria-label="Site menu">
      <div class="drawer-head">
        <a href="${ROOT}index.html" class="drawer-brand"><img src="${esc(LOGO_SRC)}" alt="" data-fallback=""> ${esc(SITE.name)}</a>
        <button type="button" class="drawer-close" data-drawer-close aria-label="Close menu">×</button>
      </div>
      <div class="drawer-scroll">
        ${user ? `<p class="drawer-hello">Hi, ${esc(String(user.name).split(" ")[0])} 👋</p>` : ""}
        <h3 class="drawer-title">Shop by category</h3>
        <ul class="drawer-list">${catHtml}</ul>
        <h3 class="drawer-title">Discover</h3>
        <ul class="drawer-list drawer-links">
          <li><a href="${PAGES}featured-products.html">🛍️ All products</a></li>
          <li><a href="${PAGES}featured-products.html?sort=best-selling">🔥 Best sellers</a></li>
          <li><a href="${PAGES}featured-products.html?sort=newest">✨ New arrivals</a></li>
          <li><a href="${PAGES}featured-products.html?sort=top-rated">⭐ Top rated</a></li>
          <li><a href="${PAGES}featured-shops.html">🏪 All makers</a></li>
          <li><a href="${PAGES}gift-planner.html">🎁 AI Gift Planner</a></li>
        </ul>
        <h3 class="drawer-title">Your account</h3>
        <ul class="drawer-list drawer-links">
          ${isBuyerOrGuest ? `<li><a href="${PAGES}cart.html">🧺 Cart (${count})</a></li><li><a href="${PAGES}wishlist.html">♡ Wishlist (${wishCount})</a></li>` : ""}
          ${user ? `<li><a href="${PAGES}notifications.html">🔔 Notifications</a></li>` : ""}
          ${accountLinks.replace(/<a /g, "<li><a ").replace(/<\/a>/g, "</a></li>")}
        </ul>
        ${!user || user.role === "buyer" ? `<a class="drawer-sell" href="${PAGES}seller-register.html">Sell on ${esc(SITE.name)} →</a>` : ""}
      </div>
    </aside>`;

  const openBtn = document.getElementById("drawerOpen");
  const open = () => {
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    openBtn.setAttribute("aria-expanded", "true");
    document.body.classList.add("no-scroll");
    const first = drawer.querySelector(".drawer-close");
    if (first) first.focus();
  };
  const close = () => {
    if (!drawer.classList.contains("is-open")) return;
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    openBtn.setAttribute("aria-expanded", "false");
    document.body.classList.remove("no-scroll");
    openBtn.focus();
  };
  openBtn.addEventListener("click", open);
  drawer.querySelectorAll("[data-drawer-close]").forEach((b) => b.addEventListener("click", close));
  drawer.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
    if (e.key === "Tab") { // focus drawer ke andar rakho
      const f = drawer.querySelectorAll("a, button, summary");
      const firstEl = f[0], lastEl = f[f.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    }
  });
  drawer.querySelectorAll("[data-logout]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); logout(); }));
}

/* ---------- Back button ---------- */
// Alag chahiye to <body data-back="featured-products.html" data-back-label="Back to shop">
const BACK_DEFAULTS = {
  "signup.html": { href: "login.html", label: "Back to login" },
  "seller-register.html": { href: "login.html", label: "Back to login" },
  "gift-results.html": { href: "gift-planner.html", label: "Back to planner" }
};

function renderBackButton() {
  if (!IN_HTML) return;
  const nav = document.getElementById("navbar");
  if (!nav) return;
  const file = PATH_NOW.split("/").pop();
  const custom = BACK_DEFAULTS[file] || {};
  const href = safeNext(document.body.dataset.back, "") || custom.href || "../index.html";
  const label = document.body.dataset.backLabel || custom.label || "Back to home";
  nav.insertAdjacentHTML("afterend",
    `<div class="back-bar"><a class="back-btn" href="${esc(href)}"><span aria-hidden="true">&larr;</span> ${esc(label)}</a></div>`);
}

function renderFooter() {
  const el = document.getElementById("footer");
  if (!el) return;
  el.innerHTML = `
    <footer class="footer">
      <div class="footer-grid">
        <div>
          <h4>${esc(SITE.name)}</h4>
          <p class="hand">${esc(SITE.tagline)}, from small shops across ${esc(SITE.country)}.</p>
        </div>
        <div>
          <h4>Explore</h4>
          <a href="${PAGES}featured-products.html">All products</a>
          <a href="${PAGES}featured-products.html?sort=best-selling">Best sellers</a>
          <a href="${PAGES}gift-planner.html">Gift Planner</a>
          <a href="${PAGES}orders.html">My orders</a>
          <a href="${PAGES}wishlist.html">Wishlist</a>
        </div>
        <div>
          <h4>Sell with us</h4>
          <a href="${PAGES}seller-register.html">Become a seller</a>
          <a href="${PAGES}seller-register.html#plans">Seller plans &amp; fees</a>
          <a href="${PAGES}login.html">Seller login</a>
        </div>
      </div>
      <p class="footer-bottom">&copy; ${new Date().getFullYear()} ${esc(SITE.name)}. Made by students, for makers.</p>
    </footer>`;
}

document.addEventListener("DOMContentLoaded", () => {
  showSplash();
  setFavicon();
  document.title = document.title.replace(/_+SITE_+/, SITE.name);
  renderNavbar();
  renderBackButton();
  renderFooter();
});
