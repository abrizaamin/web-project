import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { getErrorMessage } from "../../lib/api.js";
import { Page } from "../../components/Layout.jsx";
import { Loading } from "../../components/Feedback.jsx";
import SellerNav from "./SellerNav.jsx";
import "../../styles/seller.css";

export default function SellerDashboardPage() {
  const [shop, setShop] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [noShop, setNoShop] = useState(false);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [shopRes, dashRes] = await Promise.all([
          api.get("/shops/me"),
          api.get("/shops/me/dashboard"),
        ]);
        if (!alive) return;
        setShop(shopRes.data);
        setStats(dashRes.data);
      } catch (err) {
        if (!alive) return;
        if (err?.response?.status === 404) {
          setNoShop(true);
        } else {
          setError(getErrorMessage(err));
        }
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    return () => { alive = false; };
  }, []);

  return (
    <Page scope="pg-seller">
      <main className="container seller-page">
        <div className="seller-header">
          <div>
            <h1>Seller Studio</h1>
            <p>{shop ? `${shop.name} • ${shop.city}` : "Manage your handmade shop and products."}</p>
          </div>
          {!noShop && !loading && (
            <Link to="/seller/products" className="btn btn-primary">+ Add Product</Link>
          )}
        </div>

        <SellerNav />

        {loading && <Loading />}

        {!loading && error && (
          <div className="stitched-card" role="alert">
            <p>{error}</p>
          </div>
        )}

        {!loading && noShop && (
          <div className="empty-state">
            <h2>No shop set up yet</h2>
            <p>Submit your seller application to start listing products on Whimsy Potli.</p>
            <Link to="/seller/register" className="btn btn-primary">Become a Seller →</Link>
          </div>
        )}

        {!loading && stats && (
          <>
            {stats.shopStatus !== "active" && (
              <div className="stitched-card" role="status">
                <strong>Shop Status: {stats.shopStatus.toUpperCase()}</strong>
                <p style={{ marginTop: "0.35rem" }}>
                  {stats.shopStatus === "pending"
                    ? "Your shop application is waiting for admin approval."
                    : shop?.rejectionReason || "Your shop is currently suspended. Contact admin for details."}
                </p>
              </div>
            )}

            <div className="stats-grid">
              <div className="stat-card stat-matcha">
                <span className="stat-label">Total Products</span>
                <span className="stat-value">{stats.totalProducts}</span>
                <span className="stat-sub">{stats.approvedProducts} live • {stats.pendingProducts} pending</span>
              </div>

              <div className="stat-card">
                <span className="stat-label">Shop Status</span>
                <span className="stat-value" style={{ fontSize: "1.9rem", textTransform: "capitalize" }}>
                  {stats.shopStatus}
                </span>
                <span className="stat-sub">{shop?.defaultDeliveryFee != null ? `Default delivery: Rs ${shop.defaultDeliveryFee}` : ""}</span>
              </div>

              <div className={`stat-card ${stats.lowStockCount > 0 ? "stat-warn" : ""}`}>
                <span className="stat-label">Low Stock Items</span>
                <span className="stat-value">{stats.lowStockCount}</span>
                <span className="stat-sub">3 or fewer left in stock</span>
              </div>

              <div className="stat-card">
                <span className="stat-label">Total Orders</span>
                <span className="stat-value">{stats.totalOrders}</span>
                <span className="stat-sub">Orders module syncs automatically</span>
              </div>
            </div>

            <div className="quick-links-grid" style={{ marginBottom: "1.5rem" }}>
              <Link to="/seller/products" className="quick-link-card">
                <h3>🧶 Manage Products</h3>
                <p>Add new items, update prices & stock, or remove listings.</p>
              </Link>
              <Link to="/seller/shop-setup" className="quick-link-card">
                <h3>🏪 Shop Settings</h3>
                <p>Edit description, delivery city fees, logo, and social links.</p>
              </Link>
              <Link to="/seller/subscription" className="quick-link-card">
                <h3>💳 My Plan</h3>
                <p>View your Whimsy Potli seller subscription plan and fees.</p>
              </Link>
            </div>

            {stats.lowStockItems?.length > 0 && (
              <div className="table-wrap">
                <table className="seller-table">
                  <thead>
                    <tr>
                      <th>Low Stock Product</th>
                      <th>Price (PKR)</th>
                      <th>Stock</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.lowStockItems.map((item) => (
                      <tr key={item._id}>
                        <td><strong>{item.title}</strong></td>
                        <td>Rs {item.price}</td>
                        <td>{item.stock}</td>
                        <td style={{ textTransform: "capitalize" }}>{item.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </main>
    </Page>
  );
}