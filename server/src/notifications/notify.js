/* notify.js - SHARED helper (PDF: Member 1 likhta hai, sab use karte hain).

   import { notify } from "../notifications/notify.js";

   await notify(order.buyer, "order", `Your order ${order.code} has been shipped.`, { link: "/orders", email: true });

   - Dashboard notification banata hai
   - email: true ho to user ki email par bhi (outbox mein record)
   - KABHI throw nahi karta: notification fail ho to bhi order/payment ka kaam na ruke
*/
import mongoose from "mongoose";
import Notification, { NOTIFICATION_TYPES } from "../models/Notification.js";
import User from "../models/User.js";
import { sendEmail } from "./mailer.js";

const SUBJECTS = {
  account: "Your Whimsy Potli account",
  order: "Update on your order",
  payment: "Payment update",
  subscription: "Your seller plan",
  shop: "Your shop",
  product: "Your product",
  review: "New review",
  system: "Whimsy Potli update"
};

/* Link sirf app ke andar ka path ho (e.g. /orders) - "https://evil.com" ya "javascript:" nahi */
export function safeLink(link) {
  const s = String(link || "");
  return /^\/(?!\/)[A-Za-z0-9/_\-?=&.#%]*$/.test(s) ? s.slice(0, 200) : "";
}

/**
 * @param {string|ObjectId} userId
 * @param {string} type  account | order | payment | subscription | shop | product | review | system
 * @param {string} message
 * @param {{ link?: string, email?: boolean, subject?: string }} [options]
 */
export async function notify(userId, type, message, options = {}) {
  try {
    if (!userId || !mongoose.isValidObjectId(String(userId))) return null;
    const safeType = NOTIFICATION_TYPES.includes(type) ? type : "system";
    const text = String(message || "").trim().slice(0, 300);
    if (!text) return null;

    const n = await Notification.create({ user: userId, type: safeType, message: text, link: safeLink(options.link) });

    if (options.email) {
      const user = await User.findById(userId).select("email name");
      if (user) {
        await sendEmail({
          to: user.email,
          userId: user._id,
          subject: options.subject || SUBJECTS[safeType],
          body: `Hi ${user.name},\n\n${text}\n\n— Whimsy Potli`
        });
      }
    }
    return n;
  } catch (e) {
    console.error("notify() failed:", e.message);
    return null;
  }
}

/* Sab admins ko notify karo (e.g. nayi payment proof aayi) */
export async function notifyAdmins(type, message, options = {}) {
  const admins = await User.find({ role: "admin", status: "active" }).select("_id");
  await Promise.all(admins.map((a) => notify(a._id, type, message, options)));
}
