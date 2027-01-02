/* Layout.jsx - Navbar (☰ categories drawer), footer, page shell (owner: Member 1)
   Legacy: legacy/js/common.js (navbar/footer/drawer)
   Categories Member 2 ki API (/api/categories) se aati hain; API na ho to neeche wali default list. */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import api from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import NotificationBell from "./NotificationBell.jsx";

export const SITE = { name: "Whimsy Potli", tagline: "handmade with love", country: "Pakistan", logo: "/images/logo.png" };

const FALLBACK_CATEGORIES = [
  { slug: "crochet", name: "Crochet", image: "/images/Crochet.jpeg" },
  { slug: "candles", name: "Scented Candles", image: "/images/Candles.jpg" },
  { slug: "cakes", name: "Cakes", image: "/images/cake.jpg" },
  { slug: "paintings", name: "Paintings", image: "/images/paintings.jpg" },
  { slug: "pipe-cleaners", name: "Pipe Cleaners", image: "/images/pipe-cleaners.jpg" },
  { slug: "gift-baskets", name: "Gift Baskets", image: "/images/gift-baskets.jpg" }
];

function useCategories() {
  const [cats, setCats] = useState(FALLBACK_CATEGORIES);
  useEffect(() => {
    let alive = true;
    api.get("/categories")
      .then(({ data }) => {
        const list = Array.isArray(data) ? data : data && data.items;
        if (alive && Array.isArray(list) && list.length) setCats(list);
      })
      .catch(() => { /* Member 2 ki API abhi nahi bani - default list chalegi */ });
    return () => { alive = false; };
  }, []);
  return cats;
}

function Drawer({ open, onClose, onLogout }) {
  const { user } = useAuth();
  const cats = useCategories();
  const panelRef = useRef(null);
  const isBuyerOrGuest = !user || user.role === "buyer";

  useEffect(() => {
    if (!open) return undefined;
    document.body.classList.add("no-scroll");
    const closeBtn = panelRef.current && panelRef.current.querySelector(".drawer-close");
    if (closeBtn) closeBtn.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panelRef.current) { // keyboard focus drawer ke andar rahe
        const f = panelRef.current.querySelectorAll("a, button");
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); document.body.classList.remove("no-scroll"); };
  }, [open, onClose]);

  return (
    <div id="siteDrawer" className={`site-drawer ${open ? "is-open" : ""}`} aria-hidden={!open}>
      <div className="drawer-overlay" onClick={onClose}></div>
      <aside className="drawer-panel" role="dialog" aria-modal="true" aria-label="Site menu" ref={panelRef}>
        <div className="drawer-head">
          <Link to="/" className="drawer-brand" onClick={onClose}><img src={SITE.logo} alt="" /> {SITE.name}</Link>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Close menu">×</button>
        </div>
        <div className="drawer-scroll" onClick={(e) => { if (e.target.closest("a")) onClose(); }}>
          {user ? <p className="drawer-hello">Hi, {String(user.name).split(" ")[0]}</p> : null}
          <h3 className="drawer-title">Shop by category</h3>
          <ul className="drawer-list drawer-cats">
            {cats.map((c) => (
              <li key={c.slug || c._id}>
                <Link to={`/products?category=${encodeURIComponent(c.slug || c._id)}`}>
                  <span className="drawer-photo">{c.image ? <img src={c.image} alt="" loading="lazy" /> : String(c.name).charAt(0)}</span>{c.name}
                </Link>
              </li>
            ))}
          </ul>
          <h3 className="drawer-title">Discover</h3>
          <ul className="drawer-list drawer-links">
            <li><Link to="/products">All products</Link></li>
            <li><Link to="/products?list=best-sellers">Best sellers</Link></li>
            <li><Link to="/products?list=new-arrivals">New arrivals</Link></li>
            <li><Link to="/shops">All makers</Link></li>
          </ul>
          <h3 className="drawer-title">Your account</h3>
          <ul className="drawer-list drawer-links">
            {isBuyerOrGuest ? <>
              <li><Link to="/cart">Cart</Link></li>
              <li><Link to="/wishlist">Wishlist</Link></li>
            </> : null}
            {user ? <li><Link to="/notifications">Notifications</Link></li> : null}
            {!user ? <>
              <li><Link to="/login">Login</Link></li>
              <li><Link to="/signup">Sign up</Link></li>
            </> : <>
              {user.role === "seller" ? <>
                <li><Link to="/seller/dashboard">Seller Studio</Link></li>
                <li><Link to="/seller/subscription">My plan</Link></li>
              </> : <li><Link to="/orders">My Orders</Link></li>}
              <li><Link to="/profile">Profile</Link></li>
              <li><button type="button" className="drawer-logout" onClick={onLogout}>Logout</button></li>
            </>}
          </ul>
          {isBuyerOrGuest ? <Link className="drawer-sell" to="/seller/register">Sell on {SITE.name} →</Link> : null}
        </div>
      </aside>
    </div>
  );
}

function BagIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5.5 8.5h13l1 11a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1zM8.5 11V7a3.5 3.5 0 0 1 7 0v4" />
    </svg>
  );
}

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const btnRef = useRef(null);
  const first = user ? String(user.name || "Account").split(" ")[0] : "";
  const isBuyerOrGuest = !user || user.role === "buyer";

  const close = useCallback(() => { setOpen(false); if (btnRef.current) btnRef.current.focus(); }, []);
  const doLogout = async () => { setOpen(false); await logout(); navigate("/"); };

  return (
    <>
      <div id="navbar">
        <nav className="navbar">
          <div className="nav-left">
            <button ref={btnRef} className="drawer-btn" type="button" aria-label="Open categories menu"
              aria-controls="siteDrawer" aria-expanded={open} onClick={() => setOpen(true)}>
              <span className="burger" aria-hidden="true"><i></i><i></i><i></i></span><span className="drawer-btn-label">Categories</span>
            </button>
            <Link to="/" className="logo">
              <img className="logo-img" src={SITE.logo} alt="" />
              <span className="logo-text">{SITE.name}<small>{SITE.tagline}</small></span>
            </Link>
          </div>
          <div className="nav-links">
            <NavLink to="/products">Shop</NavLink>
            <NavLink to="/shops">Makers</NavLink>
            {isBuyerOrGuest ? <Link to="/wishlist">♡ Wishlist</Link> : null}
            {user ? <NotificationBell /> : null}
            {isBuyerOrGuest ? <Link to="/cart" className="nav-cart">Cart</Link> : null}
            {!user ? <><NavLink to="/login">Login</NavLink><NavLink to="/signup">Sign up</NavLink></>
              : <>
                {user.role === "seller" ? <NavLink to="/seller/dashboard">Seller Studio</NavLink> : <NavLink to="/orders">My Orders</NavLink>}
                <NavLink to="/profile">{first}</NavLink>
                <button type="button" className="nav-logout" onClick={doLogout}>Logout</button>
              </>}
          </div>
          <div className="nav-mobile-icons">
            {user ? <NotificationBell /> : null}
            {isBuyerOrGuest ? <Link to="/cart" className="nav-cart-mini" aria-label="Cart"><BagIcon /></Link> : null}
          </div>
        </nav>
      </div>
      <Drawer open={open} onClose={close} onLogout={doLogout} />
    </>
  );
}

export function Footer() {
  return (
    <div id="footer">
      <footer className="footer">
        <div className="footer-grid">
          <div className="footer-brand">
            <img className="footer-logo" src={SITE.logo} alt="" />
            <h4>{SITE.name}</h4>
            <p className="footer-motto">One potli. <span className="hand">endless love</span></p>
            <p className="footer-note">{SITE.tagline}, from small shops across {SITE.country}.</p>
          </div>
          <div>
            <h4>Explore</h4>
            <Link to="/products">All products</Link>
            <Link to="/products?list=best-sellers">Best sellers</Link>
            <Link to="/orders">My orders</Link>
            <Link to="/wishlist">Wishlist</Link>
          </div>
          <div>
            <h4>Sell with us</h4>
            <Link to="/seller/register">Become a seller</Link>
            <Link to="/seller/subscription">Seller plans &amp; fees</Link>
            <Link to="/login">Seller login</Link>
          </div>
        </div>
        <p className="footer-bottom">© {new Date().getFullYear()} {SITE.name}. Made by students, for makers.</p>
      </footer>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

/* Public site ka layout: navbar + page + footer */
export function SiteLayout() {
  return (
    <>
      <ScrollToTop />
      <Navbar />
      <Outlet />
      <Footer />
    </>
  );
}

/* Har page ka wrapper: CSS scope class (e.g. "pg-auth") + optional back link */
export function Page({ scope, back, children }) {
  return (
    <div className={scope || ""}>
      {back ? <div className="back-bar"><Link to={back.to} className="back-link">← {back.label || "Back"}</Link></div> : null}
      {children}
    </div>
  );
}
