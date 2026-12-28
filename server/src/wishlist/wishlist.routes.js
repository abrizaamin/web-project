/* wishlist.routes.js - /api/wishlist  (owner: Member 2)   Buyers only, each buyer sees only their own.
   Legacy: old/js/wishlist.js */
import { Router } from "express";
import { z } from "zod";
import Product from "../models/Product.js";
import Wishlist from "../models/Wishlist.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { objectId } from "../utils/validators.js";
import { ok, badRequest, notFound } from "../utils/http.js";
import { visibleProductFilter } from "../catalog/visible.js";
import { cardsInOrder } from "../catalog/cards.js";

const router = Router();
router.use(requireAuth, requireRole("buyer"));

const MAX_ITEMS = 200;

/* GET /api/wishlist  -> newest first. A product that is hidden now comes back as { _id, title, available: false } */
router.get("/", async (req, res) => {
  const saved = await Wishlist.find({ user: req.user._id }).sort({ createdAt: -1, _id: -1 }).select("product").lean();
  const ids = saved.map((w) => w.product);
  const [cards, visible] = await Promise.all([
    cardsInOrder(ids),
    visibleProductFilter().then((filter) => Product.find({ ...filter, _id: { $in: ids } }).select("_id").lean())
  ]);
  const visibleIds = new Set(visible.map((p) => String(p._id)));
  ok(res, cards.map((p) => (visibleIds.has(String(p._id)) ? { ...p, available: true } : { _id: p._id, title: p.title, available: false })));
});

/* GET /api/wishlist/ids  -> ["productId", ...]   (which hearts to fill in) */
router.get("/ids", async (req, res) => {
  const saved = await Wishlist.find({ user: req.user._id }).select("product").lean();
  ok(res, saved.map((w) => w.product));
});

/* POST /api/wishlist  { productId }  - saving the same product again is fine */
router.post("/", validate({ body: z.object({ productId: objectId }).strict() }), async (req, res) => {
  const user = req.user._id;
  const product = req.body.productId;
  if (await Wishlist.exists({ user, product })) return ok(res, { productId: product, saved: true });
  if (!(await Product.exists({ _id: product, ...(await visibleProductFilter()) }))) throw notFound("This product isn't available.");
  if (await Wishlist.countDocuments({ user }) >= MAX_ITEMS) throw badRequest(`You can save up to ${MAX_ITEMS} products.`);
  try {
    await Wishlist.create({ user, product });
  } catch (e) {
    if (e.code !== 11000) throw e; // 11000 = a double click saved it already
  }
  return ok(res, { productId: product, saved: true }, 201);
});

/* DELETE /api/wishlist/:productId */
router.delete("/:productId", validate({ params: z.object({ productId: objectId }) }), async (req, res) => {
  const { productId } = req.valid.params;
  await Wishlist.deleteOne({ user: req.user._id, product: productId });
  ok(res, { productId, saved: false });
});

export default router;
