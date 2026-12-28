/* Category.js - Categories with their sub categories (owner: Member 2).
   Products save the category SLUG (e.g. "crochet") in product.category, and the sub category slug
   in product.subCategory. That is why a slug never changes after it is created. */
import mongoose from "mongoose";

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/* "Gift Baskets" -> "gift-baskets" */
export function toSlug(text) {
  return String(text || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
}

const subCategorySchema = new mongoose.Schema({
  slug: { type: String, required: true, match: SLUG_PATTERN, maxlength: 40 },
  name: { type: String, required: true, trim: true, maxlength: 40 },
  emoji: { type: String, trim: true, maxlength: 16, default: "✨" }
}, { _id: false });

const categorySchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, match: SLUG_PATTERN, maxlength: 40 },
  name: { type: String, required: true, trim: true, maxlength: 40 },
  emoji: { type: String, trim: true, maxlength: 16, default: "🎁" },
  image: { type: String, trim: true, maxlength: 300, default: "" }, // home page card photo
  sortOrder: { type: Number, default: 100, min: 0, max: 9999 },     // smaller number shows first
  subCategories: { type: [subCategorySchema], default: [] },
  detailFields: { type: [String], default: [] }                     // labels for the seller product form (Member 4)
}, { timestamps: true });

categorySchema.index({ sortOrder: 1, name: 1 });
categorySchema.set("toJSON", { versionKey: false });

export default mongoose.models.Category || mongoose.model("Category", categorySchema);
