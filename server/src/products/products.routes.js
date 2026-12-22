import { Router } from "express";
import { z } from "zod";
import Shop from "../models/Shop.js";
import Product, { PRODUCT_STATUSES } from "../models/Product.js";
import { requireAuth, requireRole, requireOwnerOrAdmin } from "../middleware/auth.js";
import { notify, notifyAdmins } from "../notifications/notify.js";

const router = Router();

const productSchema = z.object({
  title: z.string().min(2).max(120),
  description: z.string().max(2000).optional().default(""),
  category: z.string().min(2),
  subCategory: z.string().optional().default(""),
  price: z.number().int().min(0, "Price must be a whole number in PKR"),
  stock: z.number().int().min(0).default(0),
  images: z.array(z.string()).optional().default([]),
  variations: z
    .array(z.object({ name: z.string().min(1), options: z.array(z.string()) }))
    .optional()
    .default([]),
  details: z.record(z.string()).optional().default({}),
  isBakingItem: z.boolean().optional().default(false),
  readyInDays: z.number().int().min(0).optional().default(2),
});

function sendZodError(res, err) {
  const fields = {};
  for (const issue of err.issues) {
    fields[issue.path.join(".")] = issue.message;
  }
  return res.status(400).json({ error: { message: "Validation failed", fields } });
}

/* --- Seller Product Routes --- */

// GET /api/products/mine (logged-in seller's own products)
router.get("/mine", requireAuth, async (req, res) => {
  const products = await Product.find({ owner: req.user._id }).sort({ createdAt: -1 });
  return res.json({ data: products });
});

// POST /api/products (creates product starting as "pending")
router.post("/", requireAuth, async (req, res) => {
  const shop = await Shop.findOne({ owner: req.user._id });
  if (!shop) {
    return res.status(403).json({
      error: { message: "You need a registered shop before adding products.", fields: {} },
    });
  }

  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return sendZodError(res, parsed.error);

  const product = await Product.create({
    ...parsed.data,
    shop: shop._id,
    owner: req.user._id,
    status: "pending", // Every new product starts as pending
  });

  await notifyAdmins("product", `New product "${product.title}" awaits moderation.`, {
    link: "/admin/products",
  });

  return res.status(201).json({ data: product });
});

// PATCH /api/products/:id (edit own product)
router.patch(
  "/:id",
  requireAuth,
  requireOwnerOrAdmin(async (req) => (await Product.findById(req.params.id))?.owner),
  async (req, res) => {
    const parsed = productSchema.partial().safeParse(req.body);
    if (!parsed.success) return sendZodError(res, parsed.error);

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: { message: "Product not found.", fields: {} } });
    }

    Object.assign(product, parsed.data);
    await product.save();
    return res.json({ data: product });
  }
);

// DELETE /api/products/:id (delete own product)
router.delete(
  "/:id",
  requireAuth,
  requireOwnerOrAdmin(async (req) => (await Product.findById(req.params.id))?.owner),
  async (req, res) => {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ error: { message: "Product not found.", fields: {} } });
    }
    return res.json({ data: { deleted: true, id: product._id } });
  }
);

/* --- Admin Moderation Routes --- */

// GET /api/products/admin/all?status=pending
router.get("/admin/all", requireAuth, requireRole("admin"), async (req, res) => {
  const filter = {};
  if (req.query.status && PRODUCT_STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }
  const products = await Product.find(filter)
    .populate("shop", "name status")
    .populate("owner", "name email")
    .sort({ createdAt: -1 });
  return res.json({ data: products });
});

// PATCH /api/products/:id/status (admin approve / hide / pending)
router.patch("/:id/status", requireAuth, requireRole("admin"), async (req, res) => {
  const schema = z.object({
    status: z.enum(["pending", "approved", "hidden"]),
    moderationNote: z.string().trim().optional().default(""),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return sendZodError(res, parsed.error);

  const product = await Product.findById(req.params.id);
  if (!product) {
    return res.status(404).json({ error: { message: "Product not found.", fields: {} } });
  }

  product.status = parsed.data.status;
  product.moderationNote = parsed.data.moderationNote;
  await product.save();

  await notify(product.owner, "product", `Your product "${product.title}" is now ${product.status}.`, {
    link: "/seller/products",
  });

  return res.json({ data: product });
});

export default router;