import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useCart } from "./CartContext.jsx";

const CITIES = ["Lahore", "Karachi", "Islamabad", "Faisalabad", "Multan"];

function formatPKR(n) {
  return `Rs. ${Number(n || 0).toLocaleString("en-PK")}`;
}

export default function CheckoutPage() {
  const { user } = useAuth();
  const { items, clear } = useCart();
  const navigate = useNavigate();

  const savedAddresses = user?.addresses || [];
  const [selectedIdx, setSelectedIdx] = useState("");
  const [showNewForm, setShowNewForm] = useState(false);
  const [newAddr, setNewAddr] = useState({ label: "Home", phone: "", street: "", city: "Lahore" });
  const [activeAddress, setActiveAddress] = useState(null);
  const [giftMessage, setGiftMessage] = useState("");
  const [quote, setQuote] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const hasCake = (quote?.items || []).some(
    (it) =>
      String(it.category || "").toLowerCase().includes("cake") ||
      String(it.title || "").toLowerCase().includes("cake")
  );
  const availableCities = hasCake ? ["Lahore"] : CITIES;

  useEffect(() => {
    if (!user) navigate("/login?next=/checkout");
  }, [user, navigate]);

  useEffect(() => {
    if (hasCake) {
      setNewAddr((prev) => ({ ...prev, city: "Lahore" }));
      setActiveAddress((prev) => (prev ? { ...prev, city: "Lahore" } : prev));
    }
  }, [hasCake]);

  useEffect(() => {
    if (items.length === 0) return;
    api
      .post("/orders/quote", {
        items: items.map((i) => ({ productId: i.productId, qty: i.qty, variation: i.variation || {} })),
        city: activeAddress?.city || undefined
      })
      .then((res) => setQuote(res.data || null))
      .catch(() => {});
  }, [items, activeAddress?.city]);

  const handleSelectSaved = (e) => {
    const val = e.target.value;
    setSelectedIdx(val);
    if (val !== "" && savedAddresses[Number(val)]) {
      const chosen = savedAddresses[Number(val)];
      setActiveAddress({
        ...chosen,
        street: chosen.line1,
        city: hasCake ? "Lahore" : chosen.city || "Lahore"
      });
      setShowNewForm(false);
    } else {
      setActiveAddress(null);
    }
  };

  const handleApplyNewAddress = () => {
    if (!newAddr.street.trim() || !newAddr.phone.trim()) {
      setError("Please fill in both Street address and Phone number.");
      return;
    }
    setError("");
    setActiveAddress({ ...newAddr, city: hasCake ? "Lahore" : newAddr.city });
    setSelectedIdx("");
    setShowNewForm(false);
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError("");

    if (!activeAddress || !activeAddress.street?.trim() || !activeAddress.phone?.trim()) {
      setError('Please select a saved address or click "+ Add a new address".');
      return;
    }
    if (items.length === 0) {
      navigate("/cart");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/orders", {
        items: items.map((i) => ({
          productId: i.productId,
          qty: i.qty,
          variation: i.variation || {}
        })),
        address: activeAddress,
        paymentMethod: "cod",
        giftMessage: giftMessage.trim()
      });

      const created = res.data || [];
      clear();
      const ids = created.map((o) => o._id).join(",");
      navigate(`/order-confirmation?ids=${encodeURIComponent(ids)}`);
    } catch (err) {
      setError(err.response?.data?.error?.message || "Could not place order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pg-checkout">
      <main className="container checkout-page">
        <header className="checkout-header">
          <h1>Checkout</h1>
          <p className="muted">Complete your delivery details and confirm your Cash on Delivery order.</p>
        </header>

        {error && <div className="alert alert-error" style={{ marginBottom: "1.25rem" }}>{error}</div>}

        <form onSubmit={handlePlaceOrder} className="checkout-layout" noValidate>
          <div className="checkout-main">
            <section className="checkout-card">
              <h2>1. Delivery Address</h2>

              <div className="saved-lookup-box">
                <label htmlFor="savedAddressSelect" className="lookup-title">Choose a saved address</label>
                <select id="savedAddressSelect" className="select" value={selectedIdx} onChange={handleSelectSaved}>
                  <option value="">
                    {savedAddresses.length
                      ? `-- Select a saved address (${savedAddresses.length} saved) --`
                      : "No saved addresses yet — add one below"}
                  </option>
                  {savedAddresses.map((a, idx) => (
                    <option key={idx} value={idx}>
                      {a.label || "Saved"} — {a.line1}, {a.city} ({a.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field" style={{ marginTop: "1rem" }}>
                <label htmlFor="checkoutCitySelect">Delivery City *</label>
                <select
                  id="checkoutCitySelect"
                  className="select"
                  value={activeAddress?.city || newAddr.city}
                  onChange={(e) => {
                    const city = e.target.value;
                    setNewAddr((prev) => ({ ...prev, city }));
                    setActiveAddress((prev) => (prev ? { ...prev, city } : { ...newAddr, city }));
                  }}
                >
                  {availableCities.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {hasCake && (
                  <small className="muted" style={{ display: "block", marginTop: "0.35rem" }}>
                    Fresh cakes are delivered in Lahore only.
                  </small>
                )}
              </div>

              {activeAddress && activeAddress.street && (
                <div className="active-delivery-block">
                  <div className="active-delivery-head">
                    <strong>Delivering to: {activeAddress.label || "Delivery Address"}</strong>
                    <span className="badge badge-stock">{activeAddress.city}</span>
                  </div>
                  <p>{activeAddress.street}</p>
                  <p className="muted">Phone: {activeAddress.phone}</p>
                </div>
              )}

              <div className="new-addr-toggle-row">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    const opening = !showNewForm;
                    setShowNewForm(opening);
                    if (opening) {
                      setSelectedIdx("");
                      setActiveAddress(null);
                    }
                  }}
                >
                  {showNewForm ? "Cancel new address" : "+ Add a new address"}
                </button>
              </div>

              {showNewForm && (
                <div className="new-address-box">
                  <div className="address-grid">
                    <div className="field">
                      <label>Label (Home, Office)</label>
                      <input
                        className="input"
                        value={newAddr.label}
                        onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Phone (03xx xxxxxxx) *</label>
                      <input
                        className="input"
                        value={newAddr.phone}
                        onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label>Street address *</label>
                    <input
                      className="input"
                      value={newAddr.street}
                      onChange={(e) => setNewAddr({ ...newAddr, street: e.target.value })}
                    />
                  </div>
                  <div className="address-grid align-end">
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label>City *</label>
                      <select
                        className="select"
                        value={newAddr.city}
                        onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                      >
                        {availableCities.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <button type="button" className="btn btn-matcha" onClick={handleApplyNewAddress}>
                      Add &amp; Deliver Here
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="checkout-card">
              <h2>2. Payment Method</h2>
              <div className="payment-options">
                <label className="payment-option">
                  <input type="radio" name="paymentMethod" value="cod" checked readOnly />
                  <div>
                    <strong>Cash on Delivery (COD)</strong>
                    <small className="muted">Pay in cash when your handmade parcel arrives.</small>
                  </div>
                </label>
              </div>
            </section>

            <button type="submit" disabled={submitting} className="btn btn-matcha place-order-btn">
              {submitting ? "Placing Order..." : "Place Order (COD)"}
            </button>
          </div>

          <aside className="checkout-side">
            <div className="checkout-summary">
              <h3>Order Summary</h3>
              {quote ? (
                <>
                  {quote.shops.map((s) => (
                    <div key={s.shopId} className="summary-shop-block">
                      <div className="summary-shop-title">
                        <span>{s.shopName}</span>
                        <span className="badge badge-made">1 Parcel</span>
                      </div>
                      <div className="summary-line delivery">
                        <span>Delivery {activeAddress?.city ? `(${activeAddress.city})` : ""}</span>
                        <span>{s.deliveryCharge !== null ? formatPKR(s.deliveryCharge) : "Select address"}</span>
                      </div>
                    </div>
                  ))}
                  <div className="summary-totals">
                    <div className="summary-total-row">
                      <span>Subtotal</span>
                      <span>{formatPKR(quote.subtotal)}</span>
                    </div>
                    <div className="summary-total-row">
                      <span>Total Delivery</span>
                      <span>{activeAddress ? formatPKR(quote.deliveryCharge) : "—"}</span>
                    </div>
                    <div className="summary-total-row grand">
                      <span>Total Payable (COD)</span>
                      <span>{formatPKR(quote.total)}</span>
                    </div>
                  </div>
                </>
              ) : (
                <p className="muted">Loading summary...</p>
              )}
            </div>

            <section className="checkout-card gift-card">
              <h2>3. Gift Note (Optional)</h2>
              <textarea
                className="textarea"
                placeholder="Happy Birthday! Hope this handmade gift brings a smile..."
                value={giftMessage}
                onChange={(e) => setGiftMessage(e.target.value)}
              />
            </section>
          </aside>
        </form>
      </main>
    </div>
  );
}