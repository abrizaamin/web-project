/* subscriptions.routes.js - /api/subscriptions  (seller plans + payment proof)
   Legacy: legacy/html/subscription.html + core.js ka subscription hissa */
import { Router } from "express";
import { z } from "zod";
import Payment from "../models/Payment.js";
import { getSettings } from "../models/Setting.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { uploadLimiter } from "../middleware/security.js";
import { validate } from "../middleware/validate.js";
import { ok, badRequest, conflict } from "../utils/http.js";
import { imageUpload, saveImage, deleteImage } from "../uploads/upload.js";
import { subscriptionState } from "./logic.js";
import { notify, notifyAdmins } from "../notifications/notify.js";

const router = Router();

/* GET /api/subscriptions/plans  (public - seller register page par bhi dikhte hain) */
router.get("/plans", async (req, res) => {
  const s = await getSettings();
  ok(res, { plans: s.plans, graceDays: s.graceDays, paymentAccounts: s.paymentAccounts });
});

router.use(requireAuth, requireRole("seller"));

/* GET /api/subscriptions/me  - mera plan kab tak hai + payments history */
router.get("/me", async (req, res) => {
  const s = await getSettings();
  const paidUntil = req.user.seller && req.user.seller.paidUntil;
  const payments = await Payment.find({ seller: req.user._id }).sort({ createdAt: -1 }).limit(20);
  ok(res, {
    ...subscriptionState(paidUntil, s.graceDays),
    plan: req.user.seller && req.user.seller.plan,
    payments,
    hasPending: payments.some((p) => p.status === "pending")
  });
});

/* POST /api/subscriptions/payments  (multipart: plan, method, transactionRef, proof[image]) */
const paymentBody = z.object({
  plan: z.enum(["monthly", "quarterly", "yearly"]),
  method: z.enum(["bank", "easypaisa", "jazzcash"]),
  transactionRef: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,40}$/, "Enter the transaction ID (6-40 letters/numbers)")
}).strict();

router.post("/payments", uploadLimiter, imageUpload.single("proof"), validate({ body: paymentBody }), async (req, res) => {
  if (!req.file) throw badRequest("Please upload a screenshot of your payment.", { proof: "Required" });
  if (await Payment.exists({ seller: req.user._id, status: "pending" })) {
    throw conflict("You already have a payment waiting for review. Please wait for admin approval.");
  }
  if (await Payment.exists({ method: req.body.method, transactionRef: req.body.transactionRef })) {
    throw conflict("This transaction ID was already used.", { transactionRef: "Already used" });
  }
  const settings = await getSettings();
  const plan = settings.plans.find((p) => p.key === req.body.plan);
  if (!plan) throw badRequest("Unknown plan");

  // Amount/din SERVER ki settings se - browser ka bheja hua price kabhi trust nahi karte
  const proof = await saveImage(req.file, { folder: "payment-proofs", visibility: "private" });
  let payment;
  try {
    payment = await Payment.create({
      seller: req.user._id,
      plan: plan.key, planName: plan.name, amount: plan.price, days: plan.days,
      method: req.body.method, transactionRef: req.body.transactionRef, proof
    });
  } catch (e) {
    await deleteImage(proof, "private");
    throw e;
  }
  await notify(req.user._id, "payment", `We received your payment proof for the ${plan.name} plan (Rs ${plan.price}). We'll verify it soon.`, { link: "/seller/subscription" });
  await notifyAdmins("payment", `New payment proof from ${req.user.name}: ${plan.name}, Rs ${plan.price} (${req.body.method}).`, { link: "/admin/payments" });
  ok(res, { payment }, 201);
});

export default router;
