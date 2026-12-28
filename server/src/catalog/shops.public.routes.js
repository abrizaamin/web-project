/* shops.public.routes.js - What buyers see:  GET /api/shops...   (owner: Member 2)
   Seller and admin shop routes are Member 4's (src/shops/shops.routes.js). In app.js this router comes
   AFTER Member 4's, so that /api/shops/me is not mistaken for a shop id.
   Legacy: old/js/featured-shops.js, old/js/shop.js */
import { Router } from "express";
import { z } from "zod";
import Category, { SLUG_PATTERN } from "../models/Category.js";
import Product from "../models/Product.js";
import Shop from "../models/Shop.js";
import { validate } from "../middleware/validate.js";
import { objectId } from "../utils/validators.js";
import { ok, notFound, escapeRegex } from "../utils/http.js";
import { CARD_FIELDS, CARD_SHOP } from "./cards.js";

const router = Router();
// Public fields only. The Shop document also holds CNIC and bank details - never send those.
const LIST_FIELDS = "name slug city logo description isFeatured";
const PAGE_FIELDS = "name slug city logo banner description socialLinks deliveryCities defaultDeliveryFee createdAt";

/* Totals for one shop from its products */
export function shopStats(products) {
  const ratingCount = products.reduce((sum, p) => sum + (p.ratingCount || 0), 0);
  const ratingSum = products.reduce((sum, p) => sum + (p.ratingAvg || 0) * (p.ratingCount || 0), 0);
  return {
    productCount: products.length,
    soldCount: products.reduce((sum, p) => sum + (p.soldCount || 0), 0),
    ratingAvg: ratingCount ? Math.round((ratingSum / ratingCount) * 10) / 10 : 0,
    ratingCount
  };
}

/* GET /api/shops?q=&category=&limit=   -> [{ name, city, ..., categories, productCount, soldCount, ratingAvg, ratingCount }]
   Order: shops marked "featured" first, then most sold. Home page: /api/shops?limit=3 */
const listQuery = z.object({
  q: z.string().trim().max(200).transform((s) => s.slice(0, 40)).catch(""),
  category: z.string().max(40).regex(SLUG_PATTERN).optional().catch(undefined),
  limit: z.coerce.number().int().min(1).max(100).catch(100)
});
router.get("/", validate({ query: listQuery }), async (req, res) => {
  const { q, category, limit } = req.valid.query;
  const filter = { status: "active" };
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ name: rx }, { city: rx }];
  }
  const shops = await Shop.find(filter).select(LIST_FIELDS).sort({ name: 1 }).lean();
  const products = await Product.find({ status: "approved", shop: { $in: shops.map((s) => s._id) } })
    .select("shop category soldCount ratingAvg ratingCount").lean();

  const byShop = new Map(shops.map((s) => [String(s._id), []]));
  for (const p of products) byShop.get(String(p.shop)).push(p);

  const rows = shops.map((s) => {
    const mine = byShop.get(String(s._id));
    return { ...s, categories: [...new Set(mine.map((p) => p.category))], ...shopStats(mine) };
  })
    .filter((s) => !category || s.categories.includes(category))
    .sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)) || b.soldCount - a.soldCount);
  ok(res, rows.slice(0, limit));
});

/* GET /api/shops/:id  -> { shop, stats, groups }
   groups: [{ slug, name, emoji, subCategories: [{ slug, name, products }] }] */
router.get("/:id", validate({ params: z.object({ id: objectId }) }), async (req, res) => {
  const shop = await Shop.findOne({ _id: req.valid.params.id, status: "active" }).select(PAGE_FIELDS).lean();
  if (!shop) throw notFound("This shop isn't available right now.");
  const [products, categories] = await Promise.all([
    Product.find({ shop: shop._id, status: "approved" }).sort({ soldCount: -1, _id: -1 }).select(CARD_FIELDS).populate(CARD_SHOP).lean(),
    Category.find().sort({ sortOrder: 1, name: 1 }).lean()
  ]);

  const slugs = [...new Set(products.map((p) => p.category))];
  const order = (slug) => { const i = categories.findIndex((c) => c.slug === slug); return i === -1 ? 999 : i; };
  const groups = slugs.sort((a, b) => order(a) - order(b)).map((slug) => {
    const category = categories.find((c) => c.slug === slug) || { name: slug, emoji: "🎁", subCategories: [] };
    const inCategory = products.filter((p) => p.category === slug);
    const known = category.subCategories.filter((s) => inCategory.some((p) => p.subCategory === s.slug));
    const other = inCategory.filter((p) => !known.some((s) => s.slug === p.subCategory));
    const subCategories = known.map((s) => ({ slug: s.slug, name: s.name, products: inCategory.filter((p) => p.subCategory === s.slug) }));
    if (other.length) subCategories.push({ slug: "other", name: "More items", products: other });
    return { slug, name: category.name, emoji: category.emoji, subCategories };
  });
  ok(res, { shop, stats: shopStats(products), groups });
});

export default router;
