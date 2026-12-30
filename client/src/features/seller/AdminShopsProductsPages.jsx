import { useEffect, useState } from "react";
import api, { getErrorMessage } from "../../lib/api.js";
import { Loading } from "../../components/Feedback.jsx";
import { useToast } from "../../components/Toast.jsx";

export function AdminShopsPage() {
  const toast = useToast();
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");

  async function load(status) {
    setLoading(true);
    try {
      const { data } = await api.get(`/shops/admin/all${status ? `?status=${status}` : ""}`);
      setShops(Array.isArray(data) ? data : []);
    } catch (err) {
      toast(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(filter); }, [filter]);

  const act = async (id, action) => {
    const reason = action === "approve" ? "" : window.prompt(`Reason to ${action} this shop:`) || "";
    try {
      await api.patch(`/shops/${id}/status`, { action, reason });
      toast(`Shop ${action}d.`);
      load(filter);
    } catch (err) {
      toast(getErrorMessage(err));
    }
  };

  return (
    <section>
      <div className="admin-head">
        <h1>Shops Moderation</h1>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="pending">Pending</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="">All</option>
        </select>
      </div>
      {loading ? <Loading /> : shops.length === 0 ? <p>No shops found.</p> : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Shop</th><th>Owner</th><th>City</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {shops.map((s) => (
                <tr key={s._id}>
                  <td><strong>{s.name}</strong></td>
                  <td>{s.owner?.name} ({s.owner?.email})</td>
                  <td>{s.city}</td>
                  <td>{s.status}</td>
                  <td>
                    <button type="button" className="btn btn-xs" onClick={() => act(s._id, "approve")}>Approve</button>{" "}
                    <button type="button" className="btn btn-outline btn-xs" onClick={() => act(s._id, "reject")}>Reject</button>{" "}
                    <button type="button" className="btn btn-outline btn-xs" onClick={() => act(s._id, "suspend")}>Suspend</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function AdminProductsPage() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");

  async function load(status) {
    setLoading(true);
    try {
      const { data } = await api.get(`/products/admin/all${status ? `?status=${status}` : ""}`);
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      toast(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(filter); }, [filter]);

  const setStatus = async (id, status) => {
    const moderationNote = window.prompt(`Optional note for "${status}":`) || "";
    try {
      await api.patch(`/products/${id}/status`, { status, moderationNote });
      toast(`Product marked ${status}.`);
      load(filter);
    } catch (err) {
      toast(getErrorMessage(err));
    }
  };

  return (
    <section>
      <div className="admin-head">
        <h1>Products Moderation</h1>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="hidden">Hidden</option>
          <option value="">All</option>
        </select>
      </div>
      {loading ? <Loading /> : products.length === 0 ? <p>No products found.</p> : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Product</th><th>Shop</th><th>Price</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p._id}>
                  <td><strong>{p.title}</strong></td>
                  <td>{p.shop?.name || "—"}</td>
                  <td>Rs {p.price}</td>
                  <td>{p.status}</td>
                  <td>
                    <button type="button" className="btn btn-xs" onClick={() => setStatus(p._id, "approved")}>Approve</button>{" "}
                    <button type="button" className="btn btn-outline btn-xs" onClick={() => setStatus(p._id, "hidden")}>Hide</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}