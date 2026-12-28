/* Wishlist.js - One document = one product saved by one buyer (owner: Member 2) */
import mongoose from "mongoose";

const wishlistSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true }
}, { timestamps: true });

wishlistSchema.index({ user: 1, product: 1 }, { unique: true }); // the same product can't be saved twice

export default mongoose.models.Wishlist || mongoose.model("Wishlist", wishlistSchema);
