/* NotificationBell.jsx - Navbar ki 🔔 (unread count har 60 second baad refresh) */
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";

export function useUnreadCount() {
  const { user } = useAuth();
  const location = useLocation();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user) { setUnread(0); return undefined; }
    let alive = true;
    const load = async () => {
      try {
        const { data } = await api.get("/notifications/unread-count");
        if (alive) setUnread(data.unread || 0);
      } catch { /* chup - ghanti zaroori cheez nahi */ }
    };
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 60000);
    const onChange = () => load();
    window.addEventListener("wp:notifications-changed", onChange);
    return () => { alive = false; clearInterval(t); window.removeEventListener("wp:notifications-changed", onChange); };
  }, [user, location.pathname]);

  return unread;
}

export default function NotificationBell({ to = "/notifications" }) {
  const unread = useUnreadCount();
  return (
    <Link to={to} className="nav-bell" aria-label={`Notifications, ${unread} unread`}>
      🔔{unread ? <span className="nav-dot">{unread > 9 ? "9+" : unread}</span> : null}
    </Link>
  );
}
