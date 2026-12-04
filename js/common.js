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
  const first = user ? esc(String(user.name || "Account").split(" ")[0]) : "";

  let accountLinks;
  if (!user) {
    accountLinks = `<a href="${PAGES}login.html">Login</a><a href="${PAGES}signup.html">Sign up</a>`;
  } else if (user.role === "seller") {
    accountLinks = `<a href="${PAGES}dashboard.html">Seller Studio</a><a href="#" id="logoutLink">Logout (${first})</a>`;
  } else {
    accountLinks = `<a href="${PAGES}orders.html">My Orders</a><a href="${PAGES}profile.html">${first}</a><a href="#" id="logoutLink">Logout</a>`;
  }

  const isBuyerOrGuest = !user || user.role === "buyer";
  el.innerHTML = `
    <nav class="navbar">
      <a href="${ROOT}index.html" class="logo">
        <img class="logo-img" src="${esc(LOGO_SRC)}" alt="" data-fallback="">
        <span class="logo-text">${esc(SITE.name)}<small>${esc(SITE.tagline)}</small></span>
      </a>
      <button class="nav-toggle" type="button" aria-label="Menu" aria-expanded="false" aria-controls="navLinks">&#9776;</button>
      <div class="nav-links" id="navLinks">
        <a href="${PAGES}featured-products.html">Shop</a>
        <a href="${PAGES}featured-shops.html">Makers</a>
        <a href="${PAGES}gift-planner.html" class="nav-ai">Gift Planner</a>
        ${isBuyerOrGuest ? `<a href="${PAGES}wishlist.html" aria-label="Wishlist, ${wishCount} items">♡ ${wishCount}</a>
        <a href="${PAGES}cart.html" class="nav-cart" aria-label="Cart, ${count} items">Cart (${count})</a>` : ""}
        ${accountLinks}
      </div>
    </nav>`;

  const toggle = el.querySelector(".nav-toggle");
  toggle.addEventListener("click", () => {
    const open = document.getElementById("navLinks").classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  const out = document.getElementById("logoutLink");
  if (out) out.addEventListener("click", (e) => { e.preventDefault(); logout(); });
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
