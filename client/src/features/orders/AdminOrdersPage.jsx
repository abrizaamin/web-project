import { useEffect, useState } from "react";
import api from "../../api.js";

function formatPKR(n) {
  return `Rs. ${Number(n || 0).toLocaleString("en-PK")}`;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");

  const load = () => {
    const q = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
    api.get(`/admin/orders${q}`).then((res) => setOrders(res.data?.data || []));
  };

  useEffect(() => { load(); }, [statusFilter]);

  const handleDisputeCancel = async (id) => {
    await api.patch(`/admin/orders/${id}/cancel`);
    load();
  };

  return (
    <section className="orders-page">
      <h1>All Orders</h1>
      <div style={{ margin: "1rem 0" }}>
        <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ maxWidth: 220 }}>
          <option value="">All statuses</option>
          {["Placed", "Packed", "Shipped", "Delivered", "Cancelled"].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="orders-list">
        {orders.map((o) => (
          <article key={o._id} className="order-card">
            <div className="order-card-head">
              <div>
                <h2 className="order-id">#{o._id}</h2>
                <div className="order-meta">
                  Buyer: {o.userId?.name || "Buyer"} · Shop: {o.shopId?.name || "Shop"}
                </div>
              </div>
              <span className="badge badge-stock">{o.status}</span>
            </div>
            <div className="order-card-foot">
              <strong>{formatPKR(o.total)}</strong>
              {["Placed", "Packed", "Shipped"].includes(o.status) && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDisputeCancel(o._id)}>
                  Dispute Cancel
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

