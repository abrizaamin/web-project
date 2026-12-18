/* admin.routes.js - /api/admin  (Member 1 ke admin pages: Overview, Buyers, Payments, Email outbox, Settings)
   + admin login. Har route: login + role admin. Legacy: legacy/admin/*.js */
import { Router } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import User from "../models/User.js";
import Payment from "../models/Payment.js";
import Email from "../models/Email.js";
import Setting, { getSettings } from "../models/Setting.js";
import { requireAuth, requireRole, requireFreshAdmin } from "../middleware/auth.js";
import { authLimiter } from "../middleware/security.js";
import { validate } from "../middleware/validate.js";
import { email, objectId } from "../utils/validators.js";
import { ok, notFound, badRequest, pageParams, escapeRegex } from "../utils/http.js";
import { setAuthCookie } from "../auth/tokens.js";
import { loginWithPassword } from "../auth/auth.routes.js";
import { sendPrivateFile } from "../uploads/upload.js";
import { approvePayment, rejectPayment, runSubscriptionJob } from "../subscriptions/subscription.service.js";
import { notify } from "../notifications/notify.js";

const router = Router();

/* ---------- POST /api/admin/auth/login  (alag darwaza: sirf admin accounts) ---------- */
const loginBody = z.object({ email, password: z.string().min(1).max(64) }).strict();
router.post("/auth/login", authLimiter, validate({ body: loginBody }), async (req, res) => {
  const user = await loginWithPassword(req.body.email, req.body.password, { adminOnly: true });
  setAuthCookie(res, user);
  ok(res, { user, mustChangePassword: Boolean(user.mustChangePassword) });
});

/* Neeche ke SAB routes: sirf admin. Password change pending ho to sirf /api/auth/password chalega. */
router.use(requireAuth, requireRole("admin"), requireFreshAdmin);

const idParams = z.object({ id: objectId });

/* ---------- GET /api/admin/overview ---------- */
async function countIfModel(name, filter = {}) {
  const M = mongoose.models[name]; // Order/Product/Shop dusre members ke models hain
  return M ? M.countDocuments(filter) : null;
}

router.get("/overview", async (req, res) => {
  const [buyers, sellers, blocked, pendingPayments, pendingSellers, revenueAgg, recentPayments, orders, products, shops] = await Promise.all([
    User.countDocuments({ role: "buyer" }),
    User.countDocuments({ role: "seller" }),
    User.countDocuments({ status: "blocked" }),
    Payment.countDocuments({ status: "pending" }),
    User.countDocuments({ role: "seller", "seller.verification": "pending" }),
    Payment.aggregate([{ $match: { status: "approved" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
    Payment.find().sort({ createdAt: -1 }).limit(5).populate("seller", "name email"),
    countIfModel("Order"),
    countIfModel("Product"),
    countIfModel("Shop")
  ]);
  const soon = new Date(Date.now() + 7 * 24 * 3600 * 1000);
  const expiringSoon = await User.find({ role: "seller", "seller.paidUntil": { $gte: new Date(), $lte: soon } })
    .select("name email seller.paidUntil seller.plan").sort({ "seller.paidUntil": 1 }).limit(10);
  ok(res, {
    counts: { buyers, sellers, blocked, pendingPayments, pendingSellers, orders, products, shops },
    subscriptionRevenue: revenueAgg[0] ? revenueAgg[0].total : 0,
    recentPayments,
    expiringSoon: expiringSoon.map((u) => ({ _id: u._id, name: u.name, email: u.email, paidUntil: u.seller && u.seller.paidUntil, plan: u.seller && u.seller.plan }))
  });
});

/* ---------- Buyers ---------- */
/* GET /api/admin/users?role=buyer&q=ali&status=active&page=1 */
router.get("/users", async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const role = ["buyer", "seller"].includes(req.query.role) ? req.query.role : "buyer";
  const filter = { role };
  if (["active", "blocked"].includes(req.query.status)) filter.status = req.query.status;
  if (typeof req.query.q === "string" && req.query.q.trim()) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), "i");
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter)
  ]);
  ok(res, { items, total, page, pages: Math.ceil(total / limit) });
});

/* PATCH /api/admin/users/:id/status  { status: "active"|"blocked", reason? } */
const statusBody = z.object({ status: z.enum(["active", "blocked"]), reason: z.string().trim().max(200).optional() }).strict();
router.patch("/users/:id/status", validate({ params: idParams, body: statusBody }), async (req, res) => {
  const target = await User.findById(req.valid.params.id).select("+tokenVersion");
  if (!target) throw notFound("User not found");
  if (target.role === "admin") throw badRequest("Admin accounts can't be blocked here.");
  target.status = req.body.status;
  if (req.body.status === "blocked") target.tokenVersion = (target.tokenVersion || 0) + 1; // foran logout
  await target.save();
  if (req.body.status === "active") await notify(target._id, "account", "Your account has been reactivated. Welcome back!", { email: true });
  else await notify(target._id, "account", `Your account has been blocked${req.body.reason ? `: ${req.body.reason}` : "."}`, { email: true });
  ok(res, { user: target });
});

/* ---------- Seller CNIC verification (private images) ---------- */
router.get("/sellers/:id/cnic/:side", validate({ params: z.object({ id: objectId, side: z.enum(["front", "back"]) }) }), async (req, res) => {
  const u = await User.findOne({ _id: req.valid.params.id, role: "seller" }).select("seller");
  if (!u || !u.seller) throw notFound("Seller not found");
  return sendPrivateFile(res, req.valid.params.side === "front" ? u.seller.cnicFront : u.seller.cnicBack);
});

const verifyBody = z.object({ decision: z.enum(["approved", "rejected"]), note: z.string().trim().max(200).optional() }).strict()
  .refine((b) => b.decision === "approved" || (b.note && b.note.length >= 5), { message: "Please write a reason (5+ characters)", path: ["note"] });
router.patch("/sellers/:id/verification", validate({ params: idParams, body: verifyBody }), async (req, res) => {
  const u = await User.findOne({ _id: req.valid.params.id, role: "seller" });
  if (!u) throw notFound("Seller not found");
  u.seller.verification = req.body.decision;
  u.seller.verificationNote = req.body.note || "";
  await u.save();
  await notify(u._id, "account", req.body.decision === "approved"
    ? "Your CNIC is verified ✅"
    : `Your CNIC could not be verified: ${req.body.note}`, { email: true, link: "/seller/dashboard" });
  ok(res, { user: u });
});

/* ---------- Payments ---------- */
/* GET /api/admin/payments?status=pending */
router.get("/payments", async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = {};
  if (["pending", "approved", "rejected"].includes(req.query.status)) filter.status = req.query.status;
  const [items, total, pending] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("seller", "name email phone seller.paidUntil"),
    Payment.countDocuments(filter),
    Payment.countDocuments({ status: "pending" })
  ]);
  ok(res, { items, total, pending, page, pages: Math.ceil(total / limit) });
});

/* GET /api/admin/payments/:id/proof  - screenshot (private) */
router.get("/payments/:id/proof", validate({ params: idParams }), async (req, res) => {
  const p = await Payment.findById(req.valid.params.id).select("proof");
  if (!p) throw notFound("Payment not found");
  return sendPrivateFile(res, p.proof);
});

router.post("/payments/:id/approve", validate({ params: idParams }), async (req, res) => {
  const payment = await approvePayment(req.valid.params.id, req.user._id);
  ok(res, { payment });
});

const rejectBody = z.object({ reason: z.string().trim().min(5, "Please write a clear reason").max(200) }).strict();
router.post("/payments/:id/reject", validate({ params: idParams, body: rejectBody }), async (req, res) => {
  const payment = await rejectPayment(req.valid.params.id, req.user._id, req.body.reason);
  ok(res, { payment });
});

/* POST /api/admin/subscriptions/run-check - expiry/reminder job abhi chalao (testing ke liye) */
router.post("/subscriptions/run-check", async (req, res) => {
  ok(res, await runSubscriptionJob());
});

/* ---------- Email outbox ---------- */
router.get("/emails", async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = {};
  if (["simulated", "sent", "failed"].includes(req.query.status)) filter.status = req.query.status;
  if (typeof req.query.q === "string" && req.query.q.trim()) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), "i");
    filter.$or = [{ to: rx }, { subject: rx }];
  }
  const [items, total] = await Promise.all([
    Email.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Email.countDocuments(filter)
  ]);
  ok(res, { items, total, page, pages: Math.ceil(total / limit) });
});

/* ---------- Settings ---------- */
router.get("/settings", async (req, res) => {
  ok(res, { settings: await getSettings() });
});

const planInput = z.object({
  key: z.enum(["monthly", "quarterly", "yearly"]),
  name: z.string().trim().min(2).max(30),
  price: z.number().int().min(0).max(1000000),
  days: z.number().int().min(1).max(730),
  note: z.string().trim().max(40).optional().default("")
}).strict();
const settingsBody = z.object({
  plans: z.array(planInput).length(3).refine((a) => new Set(a.map((p) => p.key)).size === 3, "Each plan once").optional(),
  graceDays: z.number().int().min(0).max(14).optional(),
  reminderDays: z.number().int().min(1).max(14).optional(),
  paymentAccounts: z.object({
    bank: z.string().trim().max(200),
    easypaisa: z.string().trim().max(200),
    jazzcash: z.string().trim().max(200)
  }).strict().optional(),
  supportEmail: email.optional()
}).strict();

router.put("/settings", validate({ body: settingsBody }), async (req, res) => {
  await getSettings(); // ensure exists
  const settings = await Setting.findByIdAndUpdate("site", { $set: req.body }, { new: true, runValidators: true });
  ok(res, { settings });
});

export default router;
