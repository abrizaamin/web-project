/* AdminLayout.jsx - Admin shell: sidebar + page (owner: Member 1). 30 min koi activity nahi = auto logout.
   Dusre members apna admin page jodne ke liye NAV mein ek line + App.jsx mein ek route (Member 1 se PR). */
import { useEffect, useRef } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../components/Toast.jsx";
import { useUnreadCount } from "../../components/NotificationBell.jsx";

const IDLE_MS = 30 * 60 * 1000;

export const ADMIN_NAV = [
  ["/admin/shops", "🏪 Shops"],
  ["/admin/products", "🧶 Products"],
  ["/admin", "📊 Overview", true],
  ["/admin/buyers", "👥 Buyers"],
  ["/admin/sellers", "🪪 Sellers"],
  ["/admin/orders", "📦 Orders"],
  ["/admin/categories", "🗂️ Categories"],
  ["/admin/reviews", "⭐ Reviews"],
  ["/admin/payments", "💳 Payments"],
  ["/admin/emails", "✉️ Email outbox"],
  ["/admin/settings", "⚙️ Settings"]
  // Member 3: ["/admin/orders", "📦 Orders"]
  // Member 4: ["/admin/shops", "🏪 Shops"], ["/admin/products", "🧶 Products"]
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const unread = useUnreadCount();
  const timer = useRef(null);

  const doLogout = async (msg) => {
    await logout();
    if (msg) toast(msg);
    navigate("/admin/login", { replace: true });
  };

  // Idle timeout
  useEffect(() => {
    const reset = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => doLogout("Logged out after 30 minutes of inactivity."), IDLE_MS);
    };
    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    return () => { clearTimeout(timer.current); events.forEach((ev) => window.removeEventListener(ev, reset)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="pg-admin admin-body">
      <div className="admin-shell">
        <aside className="admin-side">
          <div className="admin-brand"><img src="/images/logo.png" alt="" className="admin-brand-logo" /><span>Whimsy Potli <small>Admin</small></span></div>
          <nav className="admin-nav" aria-label="Admin sections">
            {ADMIN_NAV.map(([to, label, end]) => (
              <NavLink key={to} to={to} end={Boolean(end)} className={({ isActive }) => (isActive ? "active" : "")}>{label}</NavLink>
            ))}
            <NavLink to="/admin/notifications" className={({ isActive }) => (isActive ? "active" : "")}>
              🔔 Notifications <span className="nav-badge">{unread || ""}</span>
            </NavLink>
          </nav>
          <div className="admin-side-foot">
            <span>Signed in as {user && user.email}</span>
            <NavLink to="/admin/change-password">Change password</NavLink>
            <a href="/" target="_blank" rel="noopener noreferrer">View site ↗</a>
            <button type="button" className="btn btn-outline btn-xs" onClick={() => doLogout("Logged out")}>Log out</button>
          </div>
        </aside>
        <main className="admin-main" tabIndex={-1}><Outlet /></main>
      </div>
    </div>
  );
}
