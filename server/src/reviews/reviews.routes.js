/* reviews.routes.js - /api/reviews  (owner: Member 2)
   Public: read.  Buyer: write one review per product, only after delivery.  Admin: hide or delete.
   Legacy: reviews part of old/js/core.js, old/js/product.js and old/admin/admin.js */
import { Router } from "express";
import { z } from "zod";
import Product from "../models/Product.js";
import Review from "../models/Review.js";
import { requireAuth, requireRole, requireFreshAdmin } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { objectId } from "../utils/validators.js";
import { ok, forbidden, notFound, pageParams } from "../utils/http.js";
import { notify } from "../notifications/notify.js";
import { hasReceived, ratingSummary, refreshProductRating, publicName } from "./review.service.js";

const router = Router();
const buyerOnly = [requireAuth, requireRole("buyer")];
const adminOnly = [requireAuth, requireRole("admin"), requireFreshAdmin];

const productQuery = z.object({ product: objectId });
const idParams = z.object({ id: objectId });
const reviewBody = z.object({
  productId: objectId,
  rating: z.number({ invalid_type_error: "Choose 1 to 5 stars", required_error: "Choose 1 to 5 stars" })
    .int("Choose 1 to 5 stars").min(1, "Choose 1 to 5 stars").max(5, "Choose 1 to 5 stars"),
  text: z.string().trim().min(5, "Please write at least a few words").max(600, "Review is too long (max 600 characters)")
}).strict();

const NOT_DELIVERED = "You can review this item once your order of it has been delivered.";

/* ---------- Public ---------- */

/* GET /api/reviews?product=ID&page=1&limit=10  -> { summary, items, total, page, pages } */
router.get("/", validate({ query: productQuery }), async (req, res) => {
  const { product } = req.valid.query;
  const { page, limit, skip } = pageParams({ page: req.query.page, limit: req.query.limit || 10 });
  const [summary, reviews] = await Promise.all([
    ratingSummary(product),
    Review.find({ product, hidden: false }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).populate("user", "name").lean()
  ]);
  const items = reviews.map((r) => ({
    _id: r._id, rating: r.rating, text: r.text, userName: publicName(r.user && r.user.name), createdAt: r.createdAt, updatedAt: r.updatedAt
  }));
  ok(res, { summary, items, total: summary.count, page, pages: Math.max(1, Math.ceil(summary.count / limit)) });
});

/* ---------- Buyer ---------- */

/* GET /api/reviews/mine?product=ID  -> { canReview, message, review }   (which form to show on the product page) */
router.get("/mine", buyerOnly, validate({ query: productQuery }), async (req, res) => {
  const { product } = req.valid.query;
  const [review, received] = await Promise.all([
    Review.findOne({ product, user: req.user._id }).select("rating text hidden createdAt").lean(),
    hasReceived(req.user._id, product)
  ]);
  ok(res, { canReview: received, message: received ? "" : NOT_DELIVERED, review });
});

/* POST /api/reviews  { productId, rating, text }  - posting again updates the buyer's own review */
router.post("/", buyerOnly, validate({ body: reviewBody }), async (req, res) => {
  const { productId, rating, text } = req.body;
  const product = await Product.findById(productId).select("title owner").lean();
  if (!product) throw notFound("Product not found.");
  if (!(await hasReceived(req.user._id, productId))) throw forbidden(NOT_DELIVERED);

  const key = { product: productId, user: req.user._id };
  let review = await Review.findOne(key);
  let isNew = false;
  if (!review) {
    try {
      review = await Review.create({ ...key, rating, text });
      isNew = true;
    } catch (e) {
      if (e.code !== 11000) throw e; // 11000 = a double click created it already, so update that one
      review = await Review.findOne(key);
    }
  }
  if (!isNew) {
    review.set({ rating, text }); // stays hidden if an admin hid it
    await review.save();
  }
  await refreshProductRating(productId);
  if (isNew) await notify(product.owner, "review", `New ${rating}★ review on "${product.title}".`, { link: `/product/${productId}#reviews` });
  ok(res, { _id: review._id, rating: review.rating, text: review.text, hidden: review.hidden }, isNew ? 201 : 200);
});

/* ---------- Admin ---------- */

/* GET /api/reviews/admin/all?show=all|visible|hidden&page=1  -> { items, total, page, pages } */
router.get("/admin/all", adminOnly, async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = {};
  if (req.query.show === "visible") filter.hidden = false;
  if (req.query.show === "hidden") filter.hidden = true;
  const [total, items] = await Promise.all([
    Review.countDocuments(filter),
    Review.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit)
      .populate("product", "title").populate("user", "name email").select("-__v").lean()
  ]);
  ok(res, { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

/* PATCH /api/reviews/:id  { hidden: true | false } */
router.patch("/:id", adminOnly, validate({ params: idParams, body: z.object({ hidden: z.boolean() }).strict() }), async (req, res) => {
  const review = await Review.findById(req.valid.params.id);
  if (!review) throw notFound("Review not found.");
  review.hidden = req.body.hidden;
  await review.save();
  await refreshProductRating(review.product);
  ok(res, { _id: review._id, hidden: review.hidden });
});

/* DELETE /api/reviews/:id */
router.delete("/:id", adminOnly, validate({ params: idParams }), async (req, res) => {
  const review = await Review.findByIdAndDelete(req.valid.params.id);
  if (!review) throw notFound("Review not found.");
  await refreshProductRating(review.product);
  ok(res, { deleted: true, id: review._id });
});

export default router;
