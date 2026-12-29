/* products.public.routes.js - What buyers see:  GET /api/products...   (owner: Member 2)
   Seller and admin product routes are Member 4's (src/products/products.routes.js). In app.js this router
   comes AFTER Member 4's, so that /api/products/mine is not mistaken for a product id. */
import { Router } from "express";
import { z } from "zod";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import Shop from "../models/Shop.js";
import { validate } from "../middleware/validate.js";
import { objectId } from "../utils/validators.js";
import { ok, notFound, pageParams, escapeRegex } from "../utils/http.js";
import { visibleProductFilter } from "./visible.js";
import { CARD_FIELDS, CARD_SHOP, cardsInOrder } from "./cards.js";
import { LIST_SORT, SORTS, productQuery, buildProductFilter, relevanceScore, ratingScore, similarityScore } from "./product-search.js";

const router = Router();
const idParams = z.object({ id: objectId });

// Only public shop fields (never CNIC or bank details)
const DETAIL_SHOP = { path: "shop", select: "name slug city logo description socialLinks deliveryCities defaultDeliveryFee" };
const MAX_RANKED = 500; // search ranks at most this many matches

/* GET /api/products?q=&category=&sub=&shop=&min=&max=&city=&rating=&stock=1&list=&sort=&page=1&limit=12
   -> { items, total, page, pages, limit }
   sort: relevance | newest | best-selling | top-rated | price-asc | price-desc
   list: best-sellers (the 8 most sold) | new-arrivals (the 8 newest) | top-rated (4 stars or more)
   Best sellers on the home page:  /api/products?list=best-sellers&limit=4 */
router.get("/", validate({ query: productQuery }), async (req, res) => {
  const filters = req.valid.query;
  const { page, limit, skip } = pageParams({ page: req.query.page, limit: req.query.limit || 12 }, 48);
  const { filter, lookups } = await buildProductFilter(filters);
  const total = await Product.countDocuments(filter);

  const sort = SORTS[filters.sort] ? filters.sort : LIST_SORT[filters.list]; // a list has its own order
  let items;
  if (filters.sort === "relevance" && lookups.length) {
    const matches = await Product.find(filter).select("title category subCategory shop soldCount")
      .sort(SORTS["best-selling"]).limit(MAX_RANKED).lean();
    // sort() keeps the best-selling order when two products have the same score
    const ranked = matches.map((p) => ({ id: p._id, score: relevanceScore(p, lookups) })).sort((a, b) => b.score - a.score);
    items = await cardsInOrder(ranked.slice(skip, skip + limit).map((r) => r.id));
  } else if (sort === "top-rated") {
    const rated = await Product.find(filter).select("ratingAvg ratingCount").sort(SORTS["best-selling"]).lean();
    rated.sort((a, b) => ratingScore(b) - ratingScore(a)); // same score = the one sold more comes first
    items = await cardsInOrder(rated.slice(skip, skip + limit).map((p) => p._id));
  } else {
    items = await Product.find(filter).sort(SORTS[sort] || SORTS["best-selling"])
      .skip(skip).limit(limit).select(CARD_FIELDS).populate(CARD_SHOP).lean();
  }
  const reachable = filters.sort === "relevance" && lookups.length ? Math.min(total, MAX_RANKED) : total;
  ok(res, { items, total, page, pages: Math.max(1, Math.ceil(reachable / limit)), limit });
});

/* GET /api/products/suggestions?q=cro  -> { categories, shops, products }  (home search box) */
router.get("/suggestions", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 60) : "";
  if (q.length < 2) return ok(res, { categories: [], shops: [], products: [] });
  const rx = new RegExp(escapeRegex(q), "i");
  const [categories, shops, products] = await Promise.all([
    Category.find({ name: rx }).sort({ sortOrder: 1 }).limit(2).select("slug name emoji -_id").lean(),
    Shop.find({ status: "active", name: rx }).sort({ name: 1 }).limit(2).select("name slug").lean(),
    Product.find({ ...(await visibleProductFilter()), title: rx }).sort(SORTS["best-selling"]).limit(6).select("title price").lean()
  ]);
  return ok(res, { categories, shops, products });
});

/* GET /api/products/:id  -> product with its shop */
router.get("/:id", validate({ params: idParams }), async (req, res) => {
  const product = await Product.findOne({ _id: req.valid.params.id, ...(await visibleProductFilter()) })
    .select("-owner -moderationNote -__v").populate(DETAIL_SHOP).lean();
  if (!product) throw notFound("This product isn't available.");
  ok(res, product);
});

/* GET /api/products/:id/similar?limit=4  -> "You may also like" (same category, then best sellers) */
router.get("/:id/similar", validate({ params: idParams }), async (req, res) => {
  const { limit } = pageParams({ limit: req.query.limit || 4 }, 12);
  const visible = await visibleProductFilter();
  const product = await Product.findOne({ _id: req.valid.params.id, ...visible }).lean();
  if (!product) throw notFound("This product isn't available.");

  const sameCategory = await Product.find({ ...visible, category: product.category, _id: { $ne: product._id } })
    .select("subCategory price ratingAvg").sort(SORTS["best-selling"]).limit(60).lean();
  const ids = sameCategory.map((p) => ({ id: p._id, score: similarityScore(product, p) }))
    .sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.id);
  if (ids.length < limit) {
    const extra = await Product.find({ ...visible, _id: { $nin: [product._id, ...ids] } })
      .select("_id").sort(SORTS["best-selling"]).limit(limit - ids.length).lean();
    ids.push(...extra.map((p) => p._id));
  }
  ok(res, await cardsInOrder(ids));
});

export default router;
