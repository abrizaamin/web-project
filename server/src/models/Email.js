/* Email.js - Email outbox: har email ka record (admin "Email outbox" page par dikhta hai). Owner: Member 1 */
import mongoose from "mongoose";

const emailSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  to: { type: String, required: true, lowercase: true, trim: true, maxlength: 100 },
  subject: { type: String, required: true, maxlength: 150 },
  body: { type: String, required: true, maxlength: 2000 },
  // simulated = SMTP set nahi, sirf save hui | sent = asli bheji | failed = bhejne mein error
  status: { type: String, enum: ["simulated", "sent", "failed"], default: "simulated" },
  error: { type: String, maxlength: 300 }
}, { timestamps: true });

emailSchema.index({ createdAt: -1 });
emailSchema.set("toJSON", { versionKey: false });

export default mongoose.models.Email || mongoose.model("Email", emailSchema);
