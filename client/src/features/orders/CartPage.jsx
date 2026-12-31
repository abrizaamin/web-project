import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../lib/api.js";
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
        if (!cancelled) setQuote(res.data || null);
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
      <div className="pg-cart">
        <main className="container cart-page">
          <div className="cart-layout is-empty">
            <div className="empty-cart">
              <div className="empty-cart-icon">🧺</div>
              <h2>Your Potli is empty</h2>
              <p className="muted">Add some handmade goodies before checking out.</p>
              <Link to="/products" className="btn btn-primary" style={{ marginTop: "0.75rem" }}>
                Browse Products
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="pg-cart">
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
            <div className="cart-shops">
              {quote.shops.map((shop) => {
                const shopItems = quote.items.filter((it) => it.shopId === shop.shopId);
                return (
                  <section key={shop.shopId} className="shop-group">
                    <div className="shop-group-header">
                      <h2>
                        <Link to={shop.shopSlug ? `/shop/${shop.shopSlug}` : "#"}>
                          {shop.shopName}
                        </Link>
                      </h2>
                      <span className="shop-delivery-note">1 Parcel</span>
                    </div>

                    {shopItems.map((it, idx) => (
                      <div key={`${it.productId}-${idx}`} className="cart-item">
                        <Link to={`/product/${it.productId}`} className="cart-thumb">
                          {it.image ? <img src={it.image} alt={it.title} /> : "🎁"}
                        </Link>

                        <div>
                          <Link to={`/product/${it.productId}`} className="cart-item-title">
                            {it.title}
                          </Link>
                          <div className="cart-item-meta">
                            <span className="cart-item-price">{formatPKR(it.price)} each</span>
                            {!it.inStock && (
                              <span className="field-error"> · Only {it.stock} left</span>
                            )}
                          </div>
                          {it.variation && Object.keys(it.variation).length > 0 && (
                            <div className="cart-item-meta">
                              {Object.entries(it.variation).map(([k, v]) => (
                                <span key={k} className="cart-var-tag">
                                  {k}: {v}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="cart-item-actions">
                          <div className="qty-control">
                            <button
                              type="button"
                              className="qty-btn"
                              disabled={it.qty <= 1}
                              onClick={() => updateQty(it.productId, it.variation, it.qty - 1)}
                            >
                              −
                            </button>
                            <span className="qty-val">{it.qty}</span>
                            <button
                              type="button"
                              className="qty-btn"
                              onClick={() => updateQty(it.productId, it.variation, it.qty + 1)}
                            >
                              +
                            </button>
                          </div>
                          <strong>{formatPKR(it.lineTotal)}</strong>
                          <button
                            type="button"
                            className="remove-btn"
                            onClick={() => removeItem(it.productId, it.variation)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}

                    <div className="shop-group-footer">
                      <span>Shop Subtotal</span>
                      <strong>{formatPKR(shop.subtotal)}</strong>
                    </div>
                  </section>
                );
              })}
            </div>

            <aside className="cart-summary">
              <h3>Summary</h3>
              <div className="summary-row total">
                <span>Subtotal</span>
                <span>{formatPKR(quote.subtotal)}</span>
              </div>
              <p className="muted summary-warning">
                Delivery fee is calculated per shop at checkout based on your city.
              </p>
              <button
                type="button"
                className="btn btn-matcha"
                onClick={() => navigate("/checkout")}
              >
                Proceed to Checkout
              </button>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}