/* review.service.js - Review rules used by the routes and the seed (owner: Member 2) */
import mongoose from "mongoose";
import Product from "../models/Product.js";
import Review from "../models/Review.js";

/* Has this buyer received this product?
   Orders are Member 3's module. This is the ONLY place that reads them, and it expects:
     model "Order" with  userId, status: "Delivered", items: [{ productId }]
   Until that model exists nobody can review (the server still runs). If the field names are different, change them here.
   strictQuery: false = a wrong field name finds nothing. (By default Mongoose would drop it and match any order.) */
export async function hasReceived(userId, productId) {
  const Order = mongoose.models.Order;
  if (!Order) return false;
  const filter = {
    buyerId: new mongoose.Types.ObjectId(String(userId)),
    status: "Delivered",
    "items.productId": new mongoose.Types.ObjectId(String(productId))
  };
  return Boolean(await Order.findOne(filter).setOptions({ strictQuery: false }).select("_id").lean());
}

/* { average: 4.5, count: 2, stars: { 5: 1, 4: 1, 3: 0, 2: 0, 1: 0 } }  - hidden reviews are not counted */
export async function ratingSummary(productId) {
  const rows = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(String(productId)), hidden: false } },
    { $group: { _id: "$rating", count: { $sum: 1 } } }
  ]);
  const stars = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let count = 0;
  let sum = 0;
  for (const row of rows) {
    stars[row._id] = row.count;
    count += row.count;
    sum += row._id * row.count;
  }
  return { average: count ? Math.round((sum / count) * 10) / 10 : 0, count, stars };
}

/* Save the rating on the product too, so product lists can sort and filter by it quickly */
export async function refreshProductRating(productId) {
  const { average, count } = await ratingSummary(productId);
  await Product.updateOne({ _id: productId }, { $set: { ratingAvg: average, ratingCount: count } });
}

/* "Ayesha Khan" -> "Ayesha K."  (the public page doesn't show a buyer's full name) */
export function publicName(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Buyer";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
