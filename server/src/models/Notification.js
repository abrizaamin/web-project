/* Notification.js - Dashboard ki ghanti (🔔) wali notifications (owner: Member 1) */
import mongoose from "mongoose";

export const NOTIFICATION_TYPES = [
  "account", "order", "payment", "subscription", "shop", "product", "review", "system"
];

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  type: { type: String, enum: NOTIFICATION_TYPES, default: "system" },
  message: { type: String, required: true, maxlength: 300 },
  link: { type: String, maxlength: 200, default: "" }, // sirf app ke andar ka path, e.g. /orders
  read: { type: Boolean, default: false }
}, { timestamps: true });

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, read: 1 });
// 180 din purani notifications khud delete
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 3600 });

notificationSchema.set("toJSON", { versionKey: false });

export default mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
