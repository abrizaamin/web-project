/* Setting.js - Site settings ka sirf EK document (admin Settings page). Owner: Member 1 */
import mongoose from "mongoose";

export const DEFAULT_PLANS = [
  { key: "monthly", name: "Monthly", price: 2500, days: 30, note: "" },
  { key: "quarterly", name: "3 Months", price: 7000, days: 90, note: "Save Rs 500" },
  { key: "yearly", name: "Yearly", price: 25000, days: 365, note: "2 months free" }
];

export const DEFAULT_ACCOUNTS = {
  bank: "Bank transfer - details in admin settings",
  easypaisa: "Easypaisa - details in admin settings",
  jazzcash: "JazzCash - details in admin settings"
};

const planSchema = new mongoose.Schema({
  key: { type: String, enum: ["monthly", "quarterly", "yearly"], required: true },
  name: { type: String, required: true, maxlength: 30 },
  price: { type: Number, required: true, min: 0, max: 1000000 },
  days: { type: Number, required: true, min: 1, max: 730 },
  note: { type: String, maxlength: 40, default: "" }
}, { _id: false });

const settingSchema = new mongoose.Schema({
  _id: { type: String, default: "site" },
  plans: { type: [planSchema], default: DEFAULT_PLANS },
  graceDays: { type: Number, min: 0, max: 14, default: 3 },
  reminderDays: { type: Number, min: 1, max: 14, default: 3 },
  paymentAccounts: {
    bank: { type: String, maxlength: 200, default: DEFAULT_ACCOUNTS.bank },
    easypaisa: { type: String, maxlength: 200, default: DEFAULT_ACCOUNTS.easypaisa },
    jazzcash: { type: String, maxlength: 200, default: DEFAULT_ACCOUNTS.jazzcash }
  },
  supportEmail: { type: String, maxlength: 100, default: "support@whimsypotli.pk" }
}, { timestamps: true });

settingSchema.set("toJSON", { versionKey: false });

const Setting = mongoose.models.Setting || mongoose.model("Setting", settingSchema);

/* Hamesha settings wapas karo - na hon to default bana do */
export async function getSettings() {
  const existing = await Setting.findById("site");
  if (existing) return existing;
  try {
    return await Setting.create({ _id: "site" }); // defaults: plans, grace days...
  } catch (e) {
    if (e && e.code === 11000) return Setting.findById("site"); // dusri request ne isi waqt bana diya
    throw e;
  }
}

export default Setting;
