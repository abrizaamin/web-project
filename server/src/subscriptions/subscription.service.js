/* subscription.service.js - Payment approve/reject + roz ka expiry/reminder job */
import Payment from "../models/Payment.js";
import User from "../models/User.js";
import { getSettings } from "../models/Setting.js";
import { notify } from "../notifications/notify.js";
import { renewalPeriod, needsReminder } from "./logic.js";
import { makeSellerShopsLive, expireSellerShops } from "./shopLink.js";
import { badRequest, notFound, conflict } from "../utils/http.js";

const fmt = (d) => new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });

/* Admin approve kare. Atomic: "pending" se "approved" sirf EK dafa ho sakta hai (double click se 2 dafa din nahi barhte) */
export async function approvePayment(paymentId, adminId) {
  const claimed = await Payment.findOneAndUpdate(
    { _id: paymentId, status: "pending" },
    { $set: { status: "approved", reviewedBy: adminId, reviewedAt: new Date() } },
    { new: true }
  );
  if (!claimed) {
    if (await Payment.exists({ _id: paymentId })) throw conflict("This payment was already reviewed.");
    throw notFound("Payment not found");
  }
  const seller = await User.findById(claimed.seller);
  if (!seller || seller.role !== "seller") throw badRequest("Seller account not found.");

  const { start, end } = renewalPeriod(seller.seller && seller.seller.paidUntil, claimed.days);
  seller.seller = seller.seller || {};
  seller.seller.paidUntil = end;
  seller.seller.plan = claimed.plan;
  seller.seller.lastReminderFor = null;
  seller.seller.expiredNoticeFor = null;
  await seller.save();

  claimed.periodStart = start;
  claimed.periodEnd = end;
  await claimed.save();

  await makeSellerShopsLive(seller._id);
  await notify(seller._id, "subscription",
    `Payment approved ✅ Your ${claimed.planName} plan is active until ${fmt(end)}. Your shop is live!`,
    { link: "/seller/subscription", email: true });
  return claimed;
}

export async function rejectPayment(paymentId, adminId, reason) {
  const p = await Payment.findOneAndUpdate(
    { _id: paymentId, status: "pending" },
    { $set: { status: "rejected", rejectReason: reason, reviewedBy: adminId, reviewedAt: new Date() } },
    { new: true }
  );
  if (!p) {
    if (await Payment.exists({ _id: paymentId })) throw conflict("This payment was already reviewed.");
    throw notFound("Payment not found");
  }
  await notify(p.seller, "payment",
    `Your payment (${p.transactionRef}) could not be verified: ${reason}. Please submit a new proof.`,
    { link: "/seller/subscription", email: true });
  return p;
}

/* Har ghante chalta hai (server.js). Reminder + expiry. Dobara chalne se dobara message nahi jaata. */
export async function runSubscriptionJob(now = Date.now()) {
  const settings = await getSettings();
  const graceMs = settings.graceDays * 24 * 3600 * 1000;
  const result = { reminded: 0, expired: 0 };

  // 1) Reminders: jin ka plan agle reminderDays mein khatam ho raha hai
  const soon = await User.find({
    role: "seller",
    "seller.paidUntil": { $gte: new Date(now), $lte: new Date(now + settings.reminderDays * 24 * 3600 * 1000) }
  }).select("name email seller");
  for (const u of soon) {
    if (!needsReminder(u.seller, settings.reminderDays, now)) continue;
    await notify(u._id, "subscription",
      `Reminder: your seller plan ends on ${fmt(u.seller.paidUntil)}. Renew now to keep your shop live.`,
      { link: "/seller/subscription", email: true });
    await User.updateOne({ _id: u._id }, { $set: { "seller.lastReminderFor": u.seller.paidUntil } });
    result.reminded += 1;
  }

  // 2) Expiry: plan + grace days dono khatam
  const lapsed = await User.find({ role: "seller", "seller.paidUntil": { $lt: new Date(now - graceMs) } }).select("seller");
  const toExpire = lapsed.filter((u) => !(u.seller.expiredNoticeFor && new Date(u.seller.expiredNoticeFor).getTime() === new Date(u.seller.paidUntil).getTime()));
  if (toExpire.length) {
    await expireSellerShops(toExpire.map((u) => u._id));
    for (const u of toExpire) {
      await notify(u._id, "subscription", "Your seller plan has expired, so your shop is hidden. Renew any time to go live again.",
        { link: "/seller/subscription", email: true });
      await User.updateOne({ _id: u._id }, { $set: { "seller.expiredNoticeFor": u.seller.paidUntil } });
    }
    result.expired = toExpire.length;
  }
  return result;
}
