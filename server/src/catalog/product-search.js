/* product-search.js - Turns the products page filters into a MongoDB query (owner: Member 2)
   Legacy: old/js/featured-products.js (relevance + filters), getSimilarProducts in old/js/core.js */
import { z } from "zod";
import Category, { SLUG_PATTERN } from "../models/Category.js";
import Shop from "../models/Shop.js";
import { objectId } from "../utils/validators.js";
import { escapeRegex } from "../utils/http.js";
import { visibleProductFilter } from "./visible.js";

/* ---------- URL -> clean filters ----------
   These values come from the address bar, so a wrong one is IGNORED (.catch) instead of showing an error page. */
const optional = (schema) => schema.optional().catch(undefined);
const slug = z.string().max(40).regex(SLUG_PATTERN);
const rupees = z.string().regex(/^\d{1,7}$/).transform(Number);

export const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  "best-selling": { soldCount: -1, _id: -1 },
  "top-rated": { ratingAvg: -1, ratingCount: -1, _id: -1 },
  "price-asc": { price: 1, _id: -1 },
  "price-desc": { price: -1, _id: -1 }
};

export const productQuery = z.object({
  q: z.string().trim().max(200).transform((s) => s.slice(0, 60)).catch(""),
  category: optional(slug),
  sub: optional(slug),
  shop: optional(objectId),
  min: optional(rupees),
  max: optional(rupees),
  city: optional(z.string().trim().min(2).max(40)),
  rating: optional(z.string().regex(/^[1-5]$/).transform(Number)),
  stock: optional(z.literal("1")),
  sort: z.enum(["relevance", ...Object.keys(SORTS)]).catch("relevance")
});

/* "Pink  rose" -> ["pink", "rose"]  (max 6 words) */
export function searchWords(q) {
  return [...new Set(String(q || "").toLowerCase().split(/\s+/).filter(Boolean))].slice(0, 6);
}

/* ---------- Search ----------
   A word can also match a category name ("candle") or a shop name, so find those first. */
async function lookupWord(word) {
  const rx = new RegExp(escapeRegex(word), "i");
  const [categories, shops] = await Promise.all([
    Category.find({ $or: [{ name: rx }, { slug: rx }] }).select("slug").lean(),
    Shop.find({ status: "active", name: rx }).select("_id").limit(50).lean()
  ]);
  return { word, rx, categories: categories.map((c) => c.slug), shops: shops.map((s) => String(s._id)) };
}

/* Every word must match somewhere in the product */
function wordCondition({ rx, categories, shops }) {
  return { $or: [
    { title: rx }, { description: rx }, { subCategory: rx },
    { category: { $in: categories } }, { shop: { $in: shops } }
  ] };
}

/* Points: title 6 (word start) or 4, category/shop 2, description 1 */
export function relevanceScore(product, lookups) {
  const title = String(product.title || "").toLowerCase();
  let score = 0;
  for (const { word, categories, shops } of lookups) {
    if (title.split(/[^\p{L}\p{N}]+/u).some((t) => t.startsWith(word))) score += 6;
    else if (title.includes(word)) score += 4;
    else if (categories.includes(product.category) || shops.includes(String(product.shop))
      || String(product.subCategory || "").includes(word)) score += 2;
    else score += 1;
  }
  return score;
}

/* Delivery rule: baked items go to Lahore only. Other items go to the shop's cities
   (a shop with no city list delivers everywhere at its default fee). */
async function deliveryCondition(city) {
  const rx = new RegExp(`^${escapeRegex(city)}$`, "i");
  const shopIds = await Shop.find({
    status: "active", $or: [{ "deliveryCities.city": rx }, { deliveryCities: { $size: 0 } }]
  }).distinct("_id");
  const condition = { shop: { $in: shopIds } };
  return city.toLowerCase() === "lahore"
    ? { $or: [condition, { isBakingItem: true }] }
    : { ...condition, isBakingItem: { $ne: true } };
}

/* All filters together. Returns { filter, lookups } */
export async function buildProductFilter(f) {
  const and = [await visibleProductFilter()];
  if (f.category) and.push({ category: f.category });
  if (f.sub) and.push({ subCategory: f.sub });
  if (f.shop) and.push({ shop: f.shop });
  if (f.min !== undefined) and.push({ price: { $gte: f.min } });
  if (f.max !== undefined) and.push({ price: { $lte: f.max } });
  if (f.rating) and.push({ ratingAvg: { $gte: f.rating } });
  if (f.stock) and.push({ stock: { $gt: 0 } });
  if (f.city) and.push(await deliveryCondition(f.city));
  const lookups = await Promise.all(searchWords(f.q).map(lookupWord));
  and.push(...lookups.map(wordCondition));
  return { filter: { $and: and }, lookups };
}

/* "You may also like": same sub category first, then a close price, then a better rating */
export function similarityScore(product, other) {
  let score = 0;
  if (product.subCategory && product.subCategory === other.subCategory) score += 4;
  const bigger = Math.max(product.price, other.price, 1);
  score += 2 * (1 - Math.abs(product.price - other.price) / bigger);
  return score + (other.ratingAvg || 0) * 0.3;
}
