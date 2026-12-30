import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { getErrorMessage, getFieldErrors } from "../../lib/api.js";
import { Page } from "../../components/Layout.jsx";
import { useToast } from "../../components/Toast.jsx";
import "../../styles/seller.css";

export default function SellerRegisterPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [form, setForm] = useState({
    name: "",
    description: "",
    city: "Lahore",
    businessType: "individual",
    ntn: "",
    defaultDeliveryFee: "250",
    cnic: { number: "", dob: "", frontImage: "", backImage: "" },
    bank: { bankName: "", accountTitle: "", iban: "" },
    socialLinks: { instagram: "", facebook: "", whatsapp: "", website: "" },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setFieldErrors({});

    try {
      await api.post("/shops/register", {
        ...form,
        defaultDeliveryFee: Number.parseInt(form.defaultDeliveryFee, 10) || 250,
      });
      toast("Application submitted! It is now pending admin approval.");
      navigate("/notifications");
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page scope="pg-seller" back={{ to: "/", label: "Home" }}>
      <main className="container seller-page">
        <div className="seller-header">
          <div>
            <h1>Become a Seller on Whimsy Potli</h1>
            <p>Submit your shop details for admin review. You must be at least 18 years old.</p>
          </div>
        </div>

        <div className="stitched-card">
          {error && <p role="alert" style={{ color: "crimson", fontWeight: 700 }}>{error}</p>}

          <form onSubmit={handleSubmit} className="form-grid">
            <h3 className="full-span">1. Shop Details</h3>
            <label>
              Shop Name *
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={80} />
              {fieldErrors.name && <small style={{ color: "crimson" }}>{fieldErrors.name}</small>}
            </label>
            <label>
              City *
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required />
            </label>
            <label>
              Business Type
              <select value={form.businessType} onChange={(e) => setForm({ ...form, businessType: e.target.value })}>
                <option value="individual">Individual</option>
                <option value="company">Company</option>
              </select>
            </label>
            <label>
              NTN {form.businessType === "company" ? "*" : "(Optional)"}
              <input value={form.ntn} onChange={(e) => setForm({ ...form, ntn: e.target.value })} required={form.businessType === "company"} />
              {fieldErrors.ntn && <small style={{ color: "crimson" }}>{fieldErrors.ntn}</small>}
            </label>
            <label className="full-span">
              Shop Description
              <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>

            <h3 className="full-span">2. Identity Verification (CNIC)</h3>
            <label>
              CNIC Number (12345-1234567-1) *
              <input value={form.cnic.number} onChange={(e) => setForm({ ...form, cnic: { ...form.cnic, number: e.target.value } })} placeholder="12345-1234567-1" required />
              {fieldErrors["cnic.number"] && <small style={{ color: "crimson" }}>{fieldErrors["cnic.number"]}</small>}
            </label>
            <label>
              Date of Birth *
              <input type="date" value={form.cnic.dob} onChange={(e) => setForm({ ...form, cnic: { ...form.cnic, dob: e.target.value } })} required />
              {fieldErrors["cnic.dob"] && <small style={{ color: "crimson" }}>{fieldErrors["cnic.dob"]}</small>}
            </label>

            <h3 className="full-span">3. Bank Account (Payouts)</h3>
            <label>
              Bank Name *
              <input value={form.bank.bankName} onChange={(e) => setForm({ ...form, bank: { ...form.bank, bankName: e.target.value } })} required />
            </label>
            <label>
              Account Title *
              <input value={form.bank.accountTitle} onChange={(e) => setForm({ ...form, bank: { ...form.bank, accountTitle: e.target.value } })} required />
            </label>
            <label className="full-span">
              Pakistani IBAN *
              <input value={form.bank.iban} onChange={(e) => setForm({ ...form, bank: { ...form.bank, iban: e.target.value } })} placeholder="PK36SCBL0000001123456702" required />
              {fieldErrors["bank.iban"] && <small style={{ color: "crimson" }}>{fieldErrors["bank.iban"]}</small>}
            </label>

            <h3 className="full-span">4. Delivery & Socials</h3>
            <label>
              Default Delivery Fee (PKR)
              <input type="number" min="0" value={form.defaultDeliveryFee} onChange={(e) => setForm({ ...form, defaultDeliveryFee: e.target.value })} />
            </label>
            <label>
              WhatsApp (Optional)
              <input value={form.socialLinks.whatsapp} onChange={(e) => setForm({ ...form, socialLinks: { ...form.socialLinks, whatsapp: e.target.value } })} />
            </label>

            <div className="full-span">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit Seller Application"}
              </button>
            </div>
          </form>
        </div>
      </main>
    </Page>
  );
}