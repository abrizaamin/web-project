/* Payment.js - Seller subscription ki payment proofs (owner: Member 1) */
import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema({
  seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  plan: { type: String, required: true },          // monthly | quarterly | yearly
  planName: { type: String, required: true },
  amount: { type: Number, required: true, min: 0 }, // whole PKR
  days: { type: Number, required: true, min: 1 },
  method: { type: String, enum: ["bank", "easypaisa", "jazzcash"], required: true },
  transactionRef: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
  proof: {                                            // PRIVATE screenshot
    provider: { type: String, enum: ["cloudinary", "local"] },
    key: String,
    format: String
  },
  status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
  rejectReason: { type: String, maxlength: 200 },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  reviewedAt: Date,
  periodStart: Date,
  periodEnd: Date
}, { timestamps: true });

// Ek hi transaction ID do dafa use na ho (same method mein)
paymentSchema.index({ method: 1, transactionRef: 1 }, { unique: true });
paymentSchema.index({ status: 1, createdAt: -1 });

paymentSchema.set("toJSON", {
  versionKey: false,
  transform(doc, ret) {
    ret.hasProof = Boolean(ret.proof && ret.proof.key);
    delete ret.proof; // proof sirf admin ke signed link se
    return ret;
  }
});

export default mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
