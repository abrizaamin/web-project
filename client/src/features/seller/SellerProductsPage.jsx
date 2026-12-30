import { useEffect, useState } from "react";
import api, { getErrorMessage, getFieldErrors } from "../../lib/api.js";
import { Page } from "../../components/Layout.jsx";
import { Loading } from "../../components/Feedback.jsx";
import { useToast } from "../../components/Toast.jsx";
import SellerNav from "./SellerNav.jsx";
import "../../styles/seller.css";

const EMPTY_FORM = {
  title: "",
  description: "",
  category: "crochet",
  subCategory: "",
  price: "",
  stock: "1",
  imageUrl: "",
  readyInDays: "2",
  isBakingItem: false,
};

export default function SellerProductsPage() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  async function loadProducts() {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/products/mine");
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  const update = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const startEdit = (p) => {
    setEditingId(p._id);
    setFieldErrors({});
    setForm({
      title: p.title || "",
      description: p.description || "",
      category: p.category || "crochet",
      subCategory: p.subCategory || "",
      price: String(p.price ?? ""),
      stock: String(p.stock ?? 0),
      imageUrl: p.images?.[0] || "",
      readyInDays: String(p.readyInDays ?? 2),
      isBakingItem: Boolean(p.isBakingItem),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setError("");

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
      subCategory: form.subCategory.trim(),
      price: Number.parseInt(form.price, 10),
      stock: Number.parseInt(form.stock, 10),
      images: form.imageUrl.trim() ? [form.imageUrl.trim()] : [],
      readyInDays: Number.parseInt(form.readyInDays, 10) || 0,
      isBakingItem: Boolean(form.isBakingItem),
    };

    try {
      if (editingId) {
        const { data } = await api.patch(`/products/${editingId}`, payload);
        setProducts((list) => list.map((item) => (item._id === editingId ? data : item)));
        toast("Product updated!");
      } else {
        const { data } = await api.post("/products", payload);
        setProducts((list) => [data, ...list]);
        toast("Product added! It starts as pending until admin approves it.");
      }
      resetForm();
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this product permanently?")) return;
    try {
      await api.delete(`/products/${id}`);
      setProducts((list) => list.filter((p) => p._id !== id));
      toast("Product deleted.");
    } catch (err) {
      toast(getErrorMessage(err));
    }
  };

  return (
    <Page scope="pg-seller">
      <main className="container seller-page">
        <div className="seller-header">
          <div>
            <h1>My Products</h1>
            <p>Add new listings or manage your existing products.</p>
          </div>
        </div>

        <SellerNav />

        <div className="stitched-card">
          <h2>{editingId ? "Edit Product" : "Add a New Product"}</h2>
          {error && <p role="alert" style={{ color: "crimson", fontWeight: 700 }}>{error}</p>}

          <form onSubmit={handleSubmit} className="form-grid" style={{ marginTop: "1rem" }}>
            <label>
              Title *
              <input value={form.title} onChange={(e) => update("title", e.target.value)} required minLength={2} maxLength={120} />
              {fieldErrors.title && <small style={{ color: "crimson" }}>{fieldErrors.title}</small>}
            </label>

            <label>
              Category *
              <select value={form.category} onChange={(e) => update("category", e.target.value)}>
                <option value="crochet">Crochet</option>
                <option value="candles">Scented Candles</option>
                <option value="cakes">Cakes</option>
                <option value="paintings">Paintings</option>
                <option value="pipe-cleaners">Pipe Cleaners</option>
                <option value="gift-baskets">Gift Baskets</option>
              </select>
              {fieldErrors.category && <small style={{ color: "crimson" }}>{fieldErrors.category}</small>}
            </label>

            <label>
              Price (PKR whole number) *
              <input type="number" min="0" step="1" value={form.price} onChange={(e) => update("price", e.target.value)} required />
              {fieldErrors.price && <small style={{ color: "crimson" }}>{fieldErrors.price}</small>}
            </label>

            <label>
              Stock Quantity *
              <input type="number" min="0" step="1" value={form.stock} onChange={(e) => update("stock", e.target.value)} required />
              {fieldErrors.stock && <small style={{ color: "crimson" }}>{fieldErrors.stock}</small>}
            </label>

            <label>
              Sub-category (optional)
              <input value={form.subCategory} onChange={(e) => update("subCategory", e.target.value)} />
            </label>

            <label>
              Ready in Days
              <input type="number" min="0" step="1" value={form.readyInDays} onChange={(e) => update("readyInDays", e.target.value)} />
            </label>

            <label className="full-span">
              Image URL (optional)
              <input value={form.imageUrl} onChange={(e) => update("imageUrl", e.target.value)} placeholder="https://..." />
            </label>

            <label className="full-span">
              Description
              <textarea rows={3} value={form.description} onChange={(e) => update("description", e.target.value)} maxLength={2000} />
            </label>

            <label className="checkbox-row full-span">
              <input type="checkbox" checked={form.isBakingItem} onChange={(e) => update("isBakingItem", e.target.checked)} />
              This is a baking / perishable item
            </label>

            <div className="full-span action-group">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Saving..." : editingId ? "Save Changes" : "Add Product"}
              </button>
              {editingId && (
                <button type="button" className="btn btn-outline" onClick={resetForm}>
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </div>

        {loading ? (
          <Loading />
        ) : products.length === 0 ? (
          <div className="empty-state">
            <h3>No products yet</h3>
            <p>Use the form above to add your first handmade product.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="seller-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div className="product-cell">
                        <div className="table-thumb">
                          {p.images?.[0] ? <img src={p.images[0]} alt={p.title} /> : "🎁"}
                        </div>
                        <div>
                          <strong>{p.title}</strong>
                          {p.moderationNote && <div style={{ fontSize: "0.8rem", opacity: 0.8 }}>Note: {p.moderationNote}</div>}
                        </div>
                      </div>
                    </td>
                    <td>{p.category}</td>
                    <td>Rs {p.price}</td>
                    <td>{p.stock}</td>
                    <td style={{ textTransform: "capitalize" }}>{p.status}</td>
                    <td>
                      <div className="action-group">
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(p)}>Edit</button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDelete(p._id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </Page>
  );
}