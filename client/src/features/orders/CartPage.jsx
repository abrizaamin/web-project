import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api.js"; // adjust to Member 1's Axios client
import { useCart } from "./CartContext.jsx";

function formatPKR(n) {
  return `Rs. ${Number(n || 0).toLocaleString("en-PK")}`;
}

export default function CartPage() {
  const { items, updateQty, removeItem } = useCart();
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (items.length === 0) {
      setQuote(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");

    api
      .post("/orders/quote", {
        items: items.map((i) => ({
          productId: i.productId,
          qty: i.qty,
          variation: i.variation || {}
        }))
      })
      .then((res) => {
        if (!cancelled) setQuote(res.data?.data || null);
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.error?.message || "Could not load cart quote.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [items]);

  if (items.length === 0) {
    return (
      <main className="container cart-page">
        <div className="empty-orders">
          <h2>Your Potli is empty</h2>
          <p className="muted">Add some handmade goodies before checking out.</p>
          <Link to="/products" className="btn btn-primary" style={{ marginTop: "0.75rem" }}>
            Browse Products
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container cart-page">
      <header className="cart-header">
        <h1>Your Potli</h1>
        <p className="muted">Items are grouped by shop. Each shop ships separately.</p>
      </header>

      {error && <div className="alert alert-error">{error}</div>}
      {quote?.warnings?.length > 0 && (
        <div className="alert alert-info" style={{ marginBottom: "1rem" }}>
          {quote.warnings.map((w, i) => (
            <div key={i}>{w}</div>
          ))}
        </div>
      )}

      {loading && <p className="muted">Updating live prices &amp; stock...</p>}

      {quote && (
        <div className="cart-layout">
          <div className="orders-list">
            {quote.shops.map((shop) => {
              const shopItems = quote.items.filter((it) => it.shopId === shop.shopId);
              return (
                <section key={shop.shopId} className="order-card">
                  <div className="order-card-head">
                    <h2 className="order-id">{shop.shopName}</h2>
                    <span className="badge badge-made">1 Parcel</span>
                  </div>
                  <div className="order-items-list">
                    {shopItems.map((it, idx) => (
                      <div key={`${it.productId}-${idx}`} className="order-item-row">
                        <div>
                          <strong>{it.title}</strong>
                          <div className="muted" style={{ fontSize: "0.85rem" }}>
                            {formatPKR(it.price)} each
                            {!it.inStock && <span className="field-error"> · Only {it.stock} left</span>}
                          </div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => updateQty(it.productId, it.variation, it.qty - 1)}
                          >
                            −
                          </button>
                          <span>{it.qty}</span>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => updateQty(it.productId, it.variation, it.qty + 1)}
                          >
                            +
                          </button>
                          <strong>{formatPKR(it.lineTotal)}</strong>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => removeItem(it.productId, it.variation)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="order-card-foot">
                    <span>Shop Subtotal: <strong>{formatPKR(shop.subtotal)}</strong></span>
                  </div>
                </section>
              );
            })}
          </div>

          <aside className="checkout-summary">
            <h3>Summary</h3>
            <div className="summary-total-row">
              <span>Subtotal</span>
              <span>{formatPKR(quote.subtotal)}</span>
            </div>
            <p className="muted" style={{ fontSize: "0.85rem" }}>
              Delivery fee is calculated per shop at checkout based on your city.
            </p>
            <button
              type="button"
              className="btn btn-matcha place-order-btn"
              onClick={() => navigate("/checkout")}
            >
              Proceed to Checkout
            </button>
          </aside>
        </div>
      )}
    </main>
  );
}