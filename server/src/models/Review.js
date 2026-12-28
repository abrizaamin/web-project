/* Review.js - One buyer can have one review per product (owner: Member 2) */
import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  rating: { type: Number, required: true, min: 1, max: 5, validate: [Number.isInteger, "Choose 1 to 5 stars"] },
  text: { type: String, required: true, trim: true, maxlength: 600 },
  hidden: { type: Boolean, default: false } // hidden by admin: buyers can't see it and it doesn't count in the rating
}, { timestamps: true });

reviewSchema.index({ product: 1, user: 1 }, { unique: true });
reviewSchema.index({ product: 1, hidden: 1, createdAt: -1 });

export default mongoose.models.Review || mongoose.model("Review", reviewSchema);
