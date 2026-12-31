/* order-emails.js - Order placed -> 1 email to the buyer + 1 email to the admin(s).
   Uses the shared sendEmail() (plain text, saved in the outbox, sent for real only when SMTP is set in .env).
   Never throws: an email problem must never stop an order. */
import env from "../config/env.js";
import User from "../models/User.js";
import { sendEmail } from "../notifications/mailer.js";

const rs = (n) => `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
const shortId = (id) => String(id).slice(-6).toUpperCase();

function orderLines(orders, shopNames) {
  return orders.map((o, i) => {
    const items = o.items.map((it) => `   - ${it.title} x${it.qty}  ${rs(it.price * it.qty)}`).join("\n");
    return `Order #${shortId(o._id)} - ${shopNames[i] || "Shop"}\n${items}\n   Delivery: ${rs(o.deliveryFee)}   Total: ${rs(o.total)}`;
  }).join("\n\n");
}

/**
 * @param {object[]} orders     the Order documents just created (one per shop)
 * @param {string[]} shopNames  same order as `orders`
 * @param {{_id, name, email}} buyer
 */
export async function sendOrderEmails(orders, shopNames, buyer) {
  try {
    if (!orders.length) return;
    const grand = orders.reduce((sum, o) => sum + (o.total || 0), 0);
    const a = orders[0].address || {};
    const pay = orders[0].paymentMethod === "cod" ? "Cash on delivery" : orders[0].paymentMethod;
    const details = orderLines(orders, shopNames);
    const site = String(env.CLIENT_ORIGIN || "").split(",")[0].trim().replace(/\/$/, "");

    // 1) Buyer
    if (buyer?.email) {
      await sendEmail({
        to: buyer.email,
        userId: buyer._id,
        subject: `Thank you! Your Whimsy Potli order is placed (${rs(grand)})`,
        body: `Hi ${buyer.name || "there"},\n\nThank you for shopping handmade! We have received your order.\n\n${details}\n\n` +
          `Grand total: ${rs(grand)}\nPayment: ${pay}\nDeliver to: ${a.fullName || ""}, ${a.street || ""}, ${a.city || ""} (${a.phone || ""})\n\n` +
          `Track your order: ${site}/orders\n\n- Whimsy Potli`
      });
    }

    // 2) Admins: every active admin account + ADMIN_NOTIFY_EMAIL from .env (if set). Same address only once.
    const admins = await User.find({ role: "admin", status: "active" }).select("_id email").lean();
    const targets = new Map(admins.map((x) => [String(x.email).toLowerCase(), x._id]));
    if (env.ADMIN_NOTIFY_EMAIL) {
      const extra = env.ADMIN_NOTIFY_EMAIL.toLowerCase();
      if (!targets.has(extra)) targets.set(extra, undefined);
    }
    const adminBody = `New order placed on Whimsy Potli.\n\nBuyer: ${buyer?.name || ""} <${buyer?.email || ""}>\n` +
      `City: ${a.city || ""}   Phone: ${a.phone || ""}\nPayment: ${pay}\n\n${details}\n\nGrand total: ${rs(grand)}\n\nAdmin panel: ${site}/admin`;
    for (const [to, userId] of targets) {
      await sendEmail({ to, userId, subject: `New order: ${rs(grand)} from ${buyer?.name || "a buyer"}`, body: adminBody });
    }
  } catch (e) {
    console.error("sendOrderEmails failed:", e.message);
  }
}
