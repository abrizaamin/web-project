import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../lib/api.js";
import { useCart } from "./CartContext.jsx";

function formatPKR(n) {
  return `Rs. ${Number(n || 0).toLocaleString("en-PK")}`;
}

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState("All");
  const { addItem } = useCart();

  const load = () => api.get("/orders/mine").then((res) => setOrders(res.data || []));
  useEffect(() => { load(); }, []);

  const handleCancel = async (id) => {
    await api.patch(`/orders/${id}/cancel`);
    load();
  };

  const handleBuyAgain = (order) => {
    order.items.forEach((it) => addItem(it.productId, it.qty, it.variation || {}, {}, order.shopId?._id || ""));
  };

  const filtered = tab === "All" ? orders : orders.filter((o) => o.status === tab);

  return (
    <div className="pg-orders">
      <main className="container orders-page">
        <header className="page-intro">
          <h1>My Orders</h1>
          <p className="muted">View your order history and track each handmade parcel.</p>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.75rem" }}>
            {["All", "Placed", "Packed", "Shipped", "Delivered", "Cancelled"].map((s) => (
              <button
                key={s}
                type="button"
                className={`btn btn-sm ${tab === s ? "btn-primary" : "btn-outline"}`}
                onClick={() => setTab(s)}
              >
                {s}
              </button>
            ))}
          </div>
        </header>

        <div className="orders-list">
          {filtered.length === 0 ? (
            <div className="empty-orders">
              <h2>No orders found</h2>
              <Link to="/products" className="btn btn-primary" style={{ marginTop: "0.75rem" }}>
                Explore Products
              </Link>
            </div>
          ) : (
            filtered.map((order) => (
              <article key={order._id} className="order-card">
                <div className="order-card-head">
                  <div>
                    <h2 className="order-id">Order #{order._id}</h2>
                    <div className="order-meta">
                      From <strong>{order.shopId?.name || "Handmade Shop"}</strong>
                    </div>
                  </div>
                  <div className="order-badges">
                    <span className="badge badge-stock">{order.status}</span>
                  </div>
                </div>

                <div className="order-items-list">
                  {order.items.map((it, idx) => (
                    <div key={idx} className="order-item-row">
                      <span>
                        {it.title} &times; {it.qty}
                        {order.status === "Delivered" && (
                          <> · <Link to={`/product/${it.productId}#reviews`}>Write review</Link></>
                        )}
                      </span>
                      <strong>{formatPKR(it.price * it.qty)}</strong>
                    </div>
                  ))}
                </div>

                {order.giftMessage && (
                  <div className="order-gift-note">
                    <strong>Gift Note:</strong> {order.giftMessage}
                  </div>
                )}

                <div className="order-card-foot">
                  <div className="order-totals-mini">
                    Total: <strong>{formatPKR(order.total)}</strong>
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    {["Placed", "Packed"].includes(order.status) && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleCancel(order._id)}
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleBuyAgain(order)}
                    >
                      Buy Again
                    </button>
                    <Link to={`/tracking/${order._id}`} className="btn btn-primary btn-sm">
                      Track Order
                    </Link>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </main>
    </div>
  );
}