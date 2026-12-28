/* AdminReviewsPage.jsx - /admin/reviews  Hide, show or delete reviews (owner: Member 2).  Legacy: views.reviews in old/admin/admin.js */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { getErrorMessage } from "../../lib/api.js";
import { ErrorBox, Loading, fmtDate, useTitle } from "../../components/Feedback.jsx";
import { useToast } from "../../components/Toast.jsx";
import { Stars } from "./ProductCard.jsx";

export default function AdminReviewsPage() {
  useTitle("Admin · Reviews");
  const toast = useToast();
  const [show, setShow] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null); // { items, total, page, pages }
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api.get("/reviews/admin/all", { params: { show, page } });
      if (!res.data.items.length && page > 1) { setPage(page - 1); return; } // the last one on this page was deleted
      setData(res.data);
      setError("");
    } catch (err) { setError(getErrorMessage(err, "Could not load reviews.")); }
  }, [show, page]);
  useEffect(() => { load(); }, [load]);

  const run = async (id, request, message) => {
    setBusyId(id);
    try { await request(); toast(message); await load(); }
    catch (err) { toast(getErrorMessage(err), "error"); }
    finally { setBusyId(""); }
  };
  const toggle = (r) => run(r._id, () => api.patch(`/reviews/${r._id}`, { hidden: !r.hidden }), r.hidden ? "Review is visible again" : "Review hidden");
  const remove = (r) => { if (window.confirm("Delete this review? This can't be undone.")) run(r._id, () => api.delete(`/reviews/${r._id}`), "Review deleted"); };

  return (
    <>
      <h1>Reviews</h1>
      <p className="muted">Hide reviews that are abusive, fake or share personal info. Hidden reviews don't count in the product's rating.</p>
      <div className="admin-toolbar">
        <select className="select" value={show} onChange={(e) => { setShow(e.target.value); setPage(1); }} aria-label="Show reviews">
          <option value="all">All reviews</option><option value="visible">Visible</option><option value="hidden">Hidden</option>
        </select>
        {data ? <span className="muted">{data.total} review{data.total === 1 ? "" : "s"}</span> : null}
      </div>
      <ErrorBox message={error} onRetry={load} />
      {!data && !error ? <Loading /> : null}
      {data ? (
        <div className="admin-card table-scroll">
          <table className="admin-table">
            <thead><tr><th>Product</th><th>Buyer</th><th>Rating</th><th>Review</th><th>Date</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {data.items.length ? data.items.map((r) => (
                <tr key={r._id}>
                  <td>{r.product ? <Link to={`/product/${r.product._id}`} target="_blank">{r.product.title}</Link> : <span className="muted">Deleted product</span>}</td>
                  <td>{r.user ? <><strong>{r.user.name}</strong><br /><small className="muted">{r.user.email}</small></> : "-"}</td>
                  <td><Stars value={r.rating} /></td>
                  <td className="review-cell">{r.text}</td>
                  <td className="date-cell">{fmtDate(r.createdAt)}</td>
                  <td><span className={`pill ${r.hidden ? "pill-hidden" : "pill-active"}`}>{r.hidden ? "hidden" : "visible"}</span></td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn btn-outline btn-xs" disabled={busyId === r._id} onClick={() => toggle(r)}>{r.hidden ? "Show" : "Hide"}</button>
                      <button type="button" className="btn btn-outline btn-xs btn-danger" disabled={busyId === r._id} onClick={() => remove(r)}>Delete</button>
                    </div>
                  </td>
                </tr>
              )) : <tr><td colSpan="7" className="empty-row">No reviews here.</td></tr>}
            </tbody>
          </table>
          {data.pages > 1 ? (
            <div className="pager">
              <button type="button" className="btn btn-outline btn-xs" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
              <span>Page {page} of {data.pages}</span>
              <button type="button" className="btn btn-outline btn-xs" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next →</button>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
