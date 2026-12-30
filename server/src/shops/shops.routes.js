import User from "../models/User.js";
import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import Shop from "../models/Shop.js";
import Product from "../models/Product.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { notify, notifyAdmins } from "../notifications/notify.js";

const router = Router();

/* --- Helper Validators --- */
function isValidIBAN(iban) {
  const cleaned = String(iban || "").replace(/\s+/g, "").toUpperCase();
  if (!/^PK\d{2}[A-Z0-9]{20}$/.test(cleaned)) return false;
  const rearranged = cleaned.slice(4) + cleaned.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, (ch) => String(ch.charCodeAt(0) - 55));
  let remainder = 0;
  for (let i = 0; i < numeric.length; i++) {
    remainder = (remainder * 10 + Number(numeric[i])) % 97;
  }
  return remainder === 1;
}

function isAtLeast18(dobString) {
  const dob = new Date(dobString);
  if (Number.isNaN(dob.getTime())) return false;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age >= 18;
}

function sendZodError(res, err) {
  const fields = {};
  for (const issue of err.issues) {
    fields[issue.path.join(".")] = issue.message;
  }
  return res.status(400).json({ error: { message: "Validation failed", fields } });
}

const registerShopSchema = z
  .object({
    name: z.string().min(2, "Shop name is required").max(80),
    description: z.string().max(1000).optional().default(""),
    city: z.string().min(2).default("Lahore"),
    businessType: z.enum(["individual", "company"]).default("individual"),
    ntn: z.string().trim().optional().default(""),
    cnic: z.object({
      number: z.string().regex(/^\d{5}-\d{7}-\d{1}$/, "Use CNIC format 12345-1234567-1"),
      dob: z.string().refine(isAtLeast18, "Seller must be at least 18 years old"),
      frontImage: z.string().optional().default(""),
      backImage: z.string().optional().default(""),
    }),
    bank: z.object({
      bankName: z.string().min(2, "Bank name is required"),
      accountTitle: z.string().min(2, "Account title is required"),
      iban: z.string().refine(isValidIBAN, "Invalid Pakistani IBAN checksum"),
    }),
    deliveryCities: z
      .array(z.object({ city: z.string().min(2), fee: z.number().int().min(0) }))
      .optional()
      .default([]),
    defaultDeliveryFee: z.number().int().min(0).optional().default(250),
    socialLinks: z
      .object({
        instagram: z.string().optional().default(""),
        facebook: z.string().optional().default(""),
        whatsapp: z.string().optional().default(""),
        website: z.string().optional().default(""),
      })
      .optional()
      .default({}),
  })
  .superRefine((val, ctx) => {
    if (val.businessType === "company" && !val.ntn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ntn"],
        message: "NTN is required for company accounts",
      });
    }
  });

/* --- Seller Routes --- */

// POST /api/shops/register (4-step seller application)
router.post("/register", requireAuth, async (req, res) => {
  const parsed = registerShopSchema.safeParse(req.body);
  if (!parsed.success) return sendZodError(res, parsed.error);

  const existingOwnerShop = await Shop.findOne({ owner: req.user._id });
  if (existingOwnerShop) {
    return res.status(409).json({
      error: { message: "You already have a shop or pending application.", fields: {} },
    });
  }

  const existingName = await Shop.findOne({ name: parsed.data.name });
  if (existingName) {
    return res.status(409).json({
      error: { message: "Shop name is already taken.", fields: { name: "Choose a unique shop name" } },
    });
  }

  const shop = await Shop.create({
    ...parsed.data,
    owner: req.user._id,
    status: "pending",
    cnic: {
      ...parsed.data.cnic,
      dob: new Date(parsed.data.cnic.dob),
    },
  });

  await notifyAdmins("shop", `New seller application submitted for "${shop.name}".`, {
    link: "/admin/shops",
    email: true,
  });

  return res.status(201).json({ data: shop });
});

// GET /api/shops/me (seller sees own shop / application status)
router.get("/me", requireAuth, async (req, res) => {
  const shop = await Shop.findOne({ owner: req.user._id });
  if (!shop) {
    return res.status(404).json({ error: { message: "No shop found for this account.", fields: {} } });
  }
  return res.json({ data: shop });
});

// PATCH /api/shops/me (edit own shop, delivery cities, links)
router.patch("/me", requireAuth, async (req, res) => {
  const shop = await Shop.findOne({ owner: req.user._id });
  if (!shop) {
    return res.status(404).json({ error: { message: "Shop not found.", fields: {} } });
  }

  const allowed = [
    "name",
    "description",
    "city",
    "logo",
    "banner",
    "deliveryCities",
    "defaultDeliveryFee",
    "socialLinks",
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) shop[key] = req.body[key];
  }

  try {
    await shop.save();
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: { message: "Shop name already taken.", fields: { name: "Already exists" } } });
    }
    throw err;
  }

  return res.json({ data: shop });
});

// GET /api/shops/me/dashboard (seller dashboard stats)
router.get("/me/dashboard", requireAuth, async (req, res) => {
  const shop = await Shop.findOne({ owner: req.user._id });
  if (!shop) {
    return res.status(404).json({ error: { message: "Shop not found.", fields: {} } });
  }

  const [totalProducts, approvedProducts, pendingProducts, lowStockProducts] = await Promise.all([
    Product.countDocuments({ shop: shop._id }),
    Product.countDocuments({ shop: shop._id, status: "approved" }),
    Product.countDocuments({ shop: shop._id, status: "pending" }),
    Product.find({ shop: shop._id, stock: { $lte: 3 } })
      .select("title stock price status")
      .limit(20),
  ]);

  // Orders belong to Member 3 — read safely if the Order model exists
  let totalOrders = 0;
  if (mongoose.models.Order) {
    totalOrders = await mongoose.models.Order.countDocuments({ shop: shop._id });
  }

  return res.json({
    data: {
      shopStatus: shop.status,
      totalProducts,
      approvedProducts,
      pendingProducts,
      lowStockCount: lowStockProducts.length,
      lowStockItems: lowStockProducts,
      totalOrders,
    },
  });
});

/* --- Admin Routes --- */

// GET /api/shops/admin/all?status=pending
router.get("/admin/all", requireAuth, requireRole("admin"), async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const shops = await Shop.find(filter).populate("owner", "name email role status").sort({ createdAt: -1 });
  return res.json({ data: shops });
});

// PATCH /api/shops/:id/status (admin approve / reject / suspend)
router.patch("/:id/status", requireAuth, requireRole("admin"), async (req, res) => {
  const schema = z.object({
    action: z.enum(["approve", "reject", "suspend"]),
    reason: z.string().trim().optional().default(""),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return sendZodError(res, parsed.error);

  const shop = await Shop.findById(req.params.id);
  if (!shop) {
    return res.status(404).json({ error: { message: "Shop not found.", fields: {} } });
  }

  const { action, reason } = parsed.data;
  if (action === "approve") {
    await User.findOneAndUpdate({ _id: shop.owner, role: "buyer" }, { role: "seller" });
    shop.status = "active";
    shop.rejectionReason = "";
    shop.approvedAt = new Date();
    shop.approvedBy = req.user._id;
    await notify(shop.owner, "shop", `Your shop "${shop.name}" has been approved and is now live!`, {
      link: "/seller/dashboard",
      email: true,
    });
  } else if (action === "reject") {
    shop.status = "suspended";
    shop.rejectionReason = reason || "Application did not meet requirements.";
    await notify(shop.owner, "shop", `Your shop "${shop.name}" application was rejected: ${shop.rejectionReason}`, {
      link: "/seller/dashboard",
      email: true,
    });
  } else if (action === "suspend") {
    shop.status = "suspended";
    shop.rejectionReason = reason || "Suspended by admin.";
    await notify(shop.owner, "shop", `Your shop "${shop.name}" has been suspended: ${shop.rejectionReason}`, {
      link: "/seller/dashboard",
      email: true,
    });
  }

  await shop.save();
  return res.json({ data: shop });
});

export default router;