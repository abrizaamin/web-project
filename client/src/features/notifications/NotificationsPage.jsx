/* NotificationsPage.jsx - Sab notifications (legacy/js/notifications.js se port) */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { getErrorMessage } from "../../lib/api.js";
import { useToast } from "../../components/Toast.jsx";
import { Loading, ErrorBox, EmptyBox, useTitle, fmtDate } from "../../components/Feedback.jsx";

const ICONS = { account: "👤", order: "📦", payment: "💳", subscription: "🗓️", shop: "🏪", product: "🧶", review: "⭐", system: "🔔" };
const changed = () => window.dispatchEvent(new Event("wp:notifications-changed"));

export default function NotificationsPage() {
  useTitle("Notifications");
  const toast = useToast();
  const [state, setState] = useState({ items: [], unread: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [onlyUnread, setOnlyUnread] = useState(false);

  const load = useCallback(async (page = 1) => {
    setLoading(true); setError("");
    try {
      const { data } = await api.get("/notifications", { params: { page, limit: 20, unread: onlyUnread ? "true" : undefined } });
      setState((s) => ({ ...data, items: page === 1 ? data.items : [...s.items, ...data.items] }));
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  }, [onlyUnread]);

  useEffect(() => { load(1); }, [load]);

  const markRead = async (n) => {
    if (n.read) return;
    try {
      await api.patch(`/notifications/${n._id}/read`);
      setState((s) => ({ ...s, unread: Math.max(0, s.unread - 1), items: s.items.map((x) => (x._id === n._id ? { ...x, read: true } : x)) }));
      changed();
    } catch (err) { toast(getErrorMessage(err), "error"); }
  };
  const markAll = async () => {
    try {
      await api.patch("/notifications/read-all");
      setState((s) => ({ ...s, unread: 0, items: s.items.map((x) => ({ ...x, read: true })) }));
      changed();
    } catch (err) { toast(getErrorMessage(err), "error"); }
  };
  const remove = async (n) => {
    try {
      await api.delete(`/notifications/${n._id}`);
      setState((s) => ({ ...s, unread: n.read ? s.unread : Math.max(0, s.unread - 1), items: s.items.filter((x) => x._id !== n._id) }));
      changed();
    } catch (err) { toast(getErrorMessage(err), "error"); }
  };

  return (
    <main className="page-shell" style={{ maxWidth: 760 }}>
      <div className="card-head">
        <div>
          <h1 style={{ fontSize: "clamp(2rem,5vw,2.6rem)", marginBottom: ".2rem" }}>Notifications</h1>
          <p className="muted" style={{ marginTop: 0 }}>Updates about your orders, shop and payments. {state.unread ? `${state.unread} unread.` : ""}</p>
        </div>
        <div className="btn-row">
          <label className="check-row"><input type="checkbox" checked={onlyUnread} onChange={(e) => setOnlyUnread(e.target.checked)} /> Unread only</label>
          {state.unread ? <button type="button" className="btn btn-outline btn-sm" onClick={markAll}>Mark all read</button> : null}
        </div>
      </div>
      <ErrorBox message={error} onRetry={() => load(1)} />
      <div className="notif-list" aria-live="polite">
        {state.items.map((n) => (
          <article className={`notif-item ${n.read ? "" : "is-unread"}`} key={n._id} onClick={() => markRead(n)}>
            <div>
              <h2><span aria-hidden="true">{ICONS[n.type] || "🔔"}</span> {n.message}</h2>
              <small className="muted">{fmtDate(n.createdAt, true)}</small>
            </div>
            <div className="btn-col">
              {n.link ? <Link className="btn btn-outline btn-sm" to={n.link} onClick={() => markRead(n)}>Open</Link> : null}
              <button type="button" className="btn btn-outline btn-xs" aria-label="Delete notification" onClick={(e) => { e.stopPropagation(); remove(n); }}>✕</button>
            </div>
          </article>
        ))}
      </div>
      {loading ? <Loading /> : null}
      {!loading && !error && !state.items.length ? (
        <EmptyBox icon="🔔" title={onlyUnread ? "No unread notifications" : "No notifications yet"}><p className="muted">We'll let you know when something happens.</p></EmptyBox>
      ) : null}
      {!loading && state.page < state.pages ? <div className="center"><button type="button" className="btn btn-outline" onClick={() => load(state.page + 1)}>Load more</button></div> : null}
    </main>
  );
}
