import mongoose from "mongoose";

export const PRODUCT_STATUSES = ["pending", "approved", "hidden"];

const variationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true }, // e.g., "Size", "Color"
    options: [{ type: String, trim: true }],            // e.g., ["Small", "Large"]
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    category: { type: String, required: true, trim: true },
    subCategory: { type: String, trim: true, default: "" },

    price: { type: Number, required: true, min: 0 }, // Whole PKR
    stock: { type: Number, required: true, min: 0, default: 0 },
    soldCount: { type: Number, default: 0, min: 0 }, // Updated by Member 3 on orders

    images: [{ type: String }],
    variations: [variationSchema],
    details: { type: Map, of: String, default: {} }, // Category-based detail fields

    isBakingItem: { type: Boolean, default: false }, // Used by Member 3 for Lahore-only rule
    readyInDays: { type: Number, default: 2, min: 0 },

    status: {
      type: String,
      enum: PRODUCT_STATUSES,
      default: "pending",
    },
    moderationNote: { type: String, trim: true, default: "" },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

productSchema.index({ title: "text", description: "text", category: "text" });

export default mongoose.model("Product", productSchema);