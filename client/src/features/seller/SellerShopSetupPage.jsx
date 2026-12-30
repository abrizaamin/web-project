import { useEffect, useState } from "react";
import api, { getErrorMessage, getFieldErrors } from "../../lib/api.js";
import { Page } from "../../components/Layout.jsx";
import { Loading } from "../../components/Feedback.jsx";
import { useToast } from "../../components/Toast.jsx";
import SellerNav from "./SellerNav.jsx";
import "../../styles/seller.css";

export default function SellerShopSetupPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [form, setForm] = useState({
    name: "",
    description: "",
    city: "Lahore",
    logo: "",
    banner: "",
    defaultDeliveryFee: "250",
    socialLinks: { instagram: "", facebook: "", whatsapp: "", website: "" },
    deliveryCities: [],
  });
  const [newCity, setNewCity] = useState({ city: "", fee: "" });

  useEffect(() => {
    let alive = true;
    api.get("/shops/me")
      .then(({ data }) => {
        if (!alive) return;
        setForm({
          name: data.name || "",
          description: data.description || "",
          city: data.city || "Lahore",
          logo: data.logo || "",
          banner: data.banner || "",
          defaultDeliveryFee: String(data.defaultDeliveryFee ?? 250),
          socialLinks: {
            instagram: data.socialLinks?.instagram || "",
            facebook: data.socialLinks?.facebook || "",
            whatsapp: data.socialLinks?.whatsapp || "",
            website: data.socialLinks?.website || "",
          },
          deliveryCities: Array.isArray(data.deliveryCities) ? data.deliveryCities : [],
        });
      })
      .catch((err) => alive && setError(getErrorMessage(err)))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  const addCity = () => {
    if (!newCity.city.trim() || newCity.fee === "") return;
    setForm((f) => ({
      ...f,
      deliveryCities: [
        ...f.deliveryCities,
        { city: newCity.city.trim(), fee: Number.parseInt(newCity.fee, 10) || 0 },
      ],
    }));
    setNewCity({ city: "", fee: "" });
  };

  const removeCity = (idx) => {
    setForm((f) => ({
      ...f,
      deliveryCities: f.deliveryCities.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFieldErrors({});
    try {
      await api.patch("/shops/me", {
        ...form,
        defaultDeliveryFee: Number.parseInt(form.defaultDeliveryFee, 10) || 0,
        deliveryCities: form.deliveryCities.map(({ city, fee }) => ({
          city,
          fee: Number.parseInt(fee, 10) || 0,
        })),
      });
      toast("Shop settings updated!");
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page scope="pg-seller">
      <main className="container seller-page">
        <div className="seller-header">
          <div>
            <h1>Shop Settings</h1>
            <p>Update your shop profile, delivery charges, and social links.</p>
          </div>
        </div>

        <SellerNav />

        {loading ? (
          <Loading />
        ) : (
          <div className="stitched-card">
            {error && <p role="alert" style={{ color: "crimson", fontWeight: 700 }}>{error}</p>}
            <form onSubmit={handleSave} className="form-grid">
              <label>
                Shop Name *
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                {fieldErrors.name && <small style={{ color: "crimson" }}>{fieldErrors.name}</small>}
              </label>

              <label>
                Base City *
                <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required />
              </label>

              <label>
                Default Delivery Fee (PKR)
                <input type="number" min="0" value={form.defaultDeliveryFee} onChange={(e) => setForm({ ...form, defaultDeliveryFee: e.target.value })} />
              </label>

              <label>
                Logo URL
                <input value={form.logo} onChange={(e) => setForm({ ...form, logo: e.target.value })} placeholder="https://..." />
              </label>

              <label className="full-span">
                Banner URL
                <input value={form.banner} onChange={(e) => setForm({ ...form, banner: e.target.value })} placeholder="https://..." />
              </label>

              <label className="full-span">
                Shop Description
                <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </label>

              <label>
                Instagram
                <input value={form.socialLinks.instagram} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, instagram: e.target.value } })} />
              </label>
              <label>
                WhatsApp
                <input value={form.socialLinks.whatsapp} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, whatsapp: e.target.value } })} />
              </label>
              <label>
                Facebook
                <input value={form.socialLinks.facebook} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, facebook: e.target.value } })} />
              </label>
              <label>
                Website
                <input value={form.socialLinks.website} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, website: e.target.value } })} />
              </label>

              <div className="full-span">
                <h3>Custom City Delivery Charges</h3>
                <div className="action-group" style={{ marginTop: "0.5rem" }}>
                  <input placeholder="City (e.g. Karachi)" value={newCity.city} onChange={(e) => setNewCity({ ...newCity, city: e.target.value })} />
                  <input type="number" min="0" placeholder="Fee (PKR)" value={newCity.fee} onChange={(e) => setNewCity({ ...newCity, fee: e.target.value })} />
                  <button type="button" className="btn btn-outline btn-sm" onClick={addCity}>+ Add City</button>
                </div>

                {form.deliveryCities.length > 0 && (
                  <div className="city-charges-grid">
                    {form.deliveryCities.map((c, idx) => (
                      <div key={c._id || `${c.city}-${idx}`} className="city-charge-box">
                        <strong>{c.city}</strong>
                        <span>Rs {c.fee}</span>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => removeCity(idx)}>Remove</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="full-span">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Saving..." : "Save Shop Settings"}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </Page>
  );
}