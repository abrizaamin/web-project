/* categories.routes.js - /api/categories  (owner: Member 2)
   Public: read.   Admin only: create, edit, delete.
   Legacy: old/js/catalog.js, old/js/data.js */
import { Router } from "express";
import { z } from "zod";
import Category, { SLUG_PATTERN, toSlug } from "../models/Category.js";
import Product from "../models/Product.js";
import { requireAuth, requireRole, requireFreshAdmin } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { objectId } from "../utils/validators.js";
import { ok, badRequest, conflict, notFound } from "../utils/http.js";
import { visibleProductFilter } from "../catalog/visible.js";

const router = Router();
const adminOnly = [requireAuth, requireRole("admin"), requireFreshAdmin];

/* ---------- Validation ---------- */
const name = z.string().trim().min(2, "Name must be at least 2 characters").max(40);
const slug = z.string().trim().max(40).regex(SLUG_PATTERN, "Use small letters, numbers and dashes, e.g. gift-baskets");
const emoji = z.string().trim().min(1).max(16);
// Only our own images (/images/..., /uploads/...) or an https link
const image = z.string().trim().max(300).regex(/^(\/(?!\/)\S*|https:\/\/\S+)?$/, "Use a path like /images/cake.jpg or an https link");
const sortOrder = z.number().int().min(0).max(9999);
const detailFields = z.array(z.string().trim().min(1).max(40)).max(20);

const subBody = z.object({ name, slug: slug.optional(), emoji: emoji.optional() }).strict();
const createBody = z.object({
  name,
  slug: slug.optional(), // left out = made from the name
  emoji: emoji.optional(),
  image: image.optional(),
  sortOrder: sortOrder.optional(),
  detailFields: detailFields.optional(),
  subCategories: z.array(subBody).max(30).optional()
}).strict();

const notEmpty = [(body) => Object.keys(body).length > 0, "Send at least one field to change"];
// No slug here on purpose: products are linked to a category by its slug
const editBody = z.object({
  name: name.optional(), emoji: emoji.optional(), image: image.optional(),
  sortOrder: sortOrder.optional(), detailFields: detailFields.optional()
}).strict().refine(...notEmpty);
const editSubBody = z.object({ name: name.optional(), emoji: emoji.optional() }).strict().refine(...notEmpty);

const slugParams = z.object({ slug });
const idParams = z.object({ id: objectId });
const subParams = z.object({ id: objectId, subSlug: slug });

function withSlug(item) {
  const finalSlug = item.slug || toSlug(item.name);
  if (!finalSlug) throw badRequest("Please use English letters or numbers in the name.", { name: "Use English letters or numbers" });
  return { ...item, slug: finalSlug };
}

async function findCategory(id) {
  const category = await Category.findById(id);
  if (!category) throw notFound("Category not found.");
  return category;
}

/* ---------- Public ---------- */

/* GET /api/categories  -> [{ _id, slug, name, emoji, image, subCategories, detailFields, productCount }] */
router.get("/", async (req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find().sort({ sortOrder: 1, name: 1 }),
    visibleProductFilter().then((filter) => Product.aggregate([
      { $match: filter },
      { $group: { _id: "$category", count: { $sum: 1 } } }
    ]))
  ]);
  const countBySlug = new Map(counts.map((c) => [c._id, c.count]));
  ok(res, categories.map((c) => ({ ...c.toJSON(), productCount: countBySlug.get(c.slug) || 0 })));
});

/* GET /api/categories/crochet */
router.get("/:slug", validate({ params: slugParams }), async (req, res) => {
  const category = await Category.findOne({ slug: req.valid.params.slug });
  if (!category) throw notFound("Category not found.");
  const productCount = await Product.countDocuments({ ...(await visibleProductFilter()), category: category.slug });
  ok(res, { ...category.toJSON(), productCount });
});

/* ---------- Admin: categories ---------- */

/* POST /api/categories  { name, slug?, emoji?, image?, sortOrder?, detailFields?, subCategories? } */
router.post("/", adminOnly, validate({ body: createBody }), async (req, res) => {
  const data = withSlug(req.body);
  data.subCategories = (data.subCategories || []).map(withSlug);
  const subSlugs = data.subCategories.map((s) => s.slug);
  if (new Set(subSlugs).size !== subSlugs.length) throw badRequest("Two sub categories have the same slug.");
  if (await Category.exists({ slug: data.slug })) throw conflict("This category already exists.", { name: "Already exists" });
  ok(res, await Category.create(data), 201);
});

/* PATCH /api/categories/:id  { name?, emoji?, image?, sortOrder?, detailFields? } */
router.patch("/:id", adminOnly, validate({ params: idParams, body: editBody }), async (req, res) => {
  const category = await findCategory(req.valid.params.id);
  category.set(req.body);
  await category.save();
  ok(res, category);
});

/* DELETE /api/categories/:id  - not allowed while any product still uses it */
router.delete("/:id", adminOnly, validate({ params: idParams }), async (req, res) => {
  const category = await findCategory(req.valid.params.id);
  const used = await Product.countDocuments({ category: category.slug });
  if (used) throw conflict(`${used} product(s) use this category. Move or delete them first.`);
  await category.deleteOne();
  ok(res, { deleted: true, id: category._id });
});

/* ---------- Admin: sub categories ---------- */

/* POST /api/categories/:id/sub-categories  { name, slug?, emoji? } */
router.post("/:id/sub-categories", adminOnly, validate({ params: idParams, body: subBody }), async (req, res) => {
  const category = await findCategory(req.valid.params.id);
  const sub = withSlug(req.body);
  if (category.subCategories.length >= 30) throw badRequest("A category can have up to 30 sub categories.");
  if (category.subCategories.some((s) => s.slug === sub.slug)) throw conflict("This sub category already exists.", { name: "Already exists" });
  category.subCategories.push(sub);
  await category.save();
  ok(res, category, 201);
});

/* PATCH /api/categories/:id/sub-categories/:subSlug  { name?, emoji? } */
router.patch("/:id/sub-categories/:subSlug", adminOnly, validate({ params: subParams, body: editSubBody }), async (req, res) => {
  const category = await findCategory(req.valid.params.id);
  const sub = category.subCategories.find((s) => s.slug === req.valid.params.subSlug);
  if (!sub) throw notFound("Sub category not found.");
  sub.set(req.body);
  await category.save();
  ok(res, category);
});

/* DELETE /api/categories/:id/sub-categories/:subSlug */
router.delete("/:id/sub-categories/:subSlug", adminOnly, validate({ params: subParams }), async (req, res) => {
  const category = await findCategory(req.valid.params.id);
  const { subSlug } = req.valid.params;
  if (!category.subCategories.some((s) => s.slug === subSlug)) throw notFound("Sub category not found.");
  const used = await Product.countDocuments({ category: category.slug, subCategory: subSlug });
  if (used) throw conflict(`${used} product(s) use this sub category. Move or delete them first.`);
  category.subCategories = category.subCategories.filter((s) => s.slug !== subSlug);
  await category.save();
  ok(res, category);
});

export default router;
