import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../lib/api.js";

const STEPS = ["Placed", "Packed", "Shipped", "Delivered"];

export default function TrackingPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);

  useEffect(() => {
    api.get(`/orders/${id}`).then((res) => setOrder(res.data || null)).catch(() => setOrder(null));
  }, [id]);

  if (!order) {
    return (
      <div className="pg-orders">
        <main className="container orders-page">
          <div className="empty-orders">
            <h2>Order not found</h2>
            <Link to="/orders" className="btn btn-primary">View My Orders</Link>
          </div>
        </main>
      </div>
    );
  }

  const currentIdx = STEPS.indexOf(order.status);

  return (
    <div className="pg-orders">
      <main className="container orders-page">
        <header className="page-intro">
          <h1>Order Tracking</h1>
          <p className="muted">Order #{order._id}</p>
        </header>

        <article className="tracking-card">
          {order.status === "Cancelled" ? (
            <div className="alert alert-error">This order was cancelled.</div>
          ) : (
            <div
              className="tracker-wrap"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, 1fr)",
                gap: "0.75rem",
                textAlign: "center"
              }}
            >
              {STEPS.map((s, idx) => (
                <div
                  key={s}
                  className={`badge ${idx < currentIdx ? "badge-stock" : idx === currentIdx ? "badge-gift" : "badge-made"}`}
                  style={{ padding: "0.75rem" }}
                >
                  {s}
                </div>
              ))}
            </div>
          )}

          <div className="tracking-details-grid">
            <div className="detail-box">
              <h4>Courier &amp; Parcel Info</h4>
              <p><strong>Courier:</strong> {order.tracking?.courier || "Assigned once packed"}</p>
              <p><strong>Tracking #:</strong> {order.tracking?.trackingNo || "Pending dispatch"}</p>
              <p className="muted">{order.tracking?.note || "Your maker is preparing your order."}</p>
            </div>
            <div className="detail-box">
              <h4>Delivery Address</h4>
              <p>{order.address?.street}, {order.address?.city}</p>
              <p className="muted">Phone: {order.address?.phone}</p>
            </div>
          </div>
        </article>
      </main>
    </div>
  );
}