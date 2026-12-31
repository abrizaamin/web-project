import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../../lib/api.js";

function formatPKR(n) {
  return `Rs. ${Number(n || 0).toLocaleString("en-PK")}`;
}

export default function OrderConfirmationPage() {
  const [params] = useSearchParams();
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    const ids = (params.get("ids") || "").split(",").filter(Boolean);
    api.get("/orders/mine").then((res) => {
      const all = res.data || [];
      setOrders(ids.length ? all.filter((o) => ids.includes(o._id)) : all.slice(0, 1));
    });
  }, [params]);

  return (
    <div className="pg-orders">
      <main className="container orders-page">
        <section className="confirm-hero">
          <div className="confirm-icon">🎉</div>
          <h1>Thank you for your order!</h1>
          <p className="muted">Your handmade goodies are now with the makers.</p>
          <div className="confirm-actions">
            <Link to="/orders" className="btn btn-primary">My Orders</Link>
            <Link to="/products" className="btn btn-outline">Continue Shopping</Link>
          </div>
        </section>

        <div className="orders-list">
          {orders.map((order) => (
            <article key={order._id} className="order-card">
              <div className="order-card-head">
                <div>
                  <h2 className="order-id">Order #{order._id}</h2>
                  <div className="order-meta">
                    Shop: <strong>{order.shopId?.name || "Handmade Shop"}</strong> · Delivering to {order.address?.city}
                  </div>
                </div>
                <div className="order-badges">
                  <span className="badge badge-stock">{order.status}</span>
                  <span className="badge badge-made">
                    COD ({order.paymentStatus || "Pending"})
                  </span>
                </div>
              </div>
              <div className="order-card-foot">
                <div className="order-totals-mini">
                  Subtotal: {formatPKR(order.subtotal)} + Delivery: {formatPKR(order.deliveryCharge)} ·{" "}
                  Total: <strong>{formatPKR(order.total)}</strong>
                </div>
                <Link to={`/tracking/${order._id}`} className="btn btn-matcha">Track Order</Link>
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}