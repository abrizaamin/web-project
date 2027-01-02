/* sold-count.js - Keeps "soldCount" of the products up to date (owner: Member 2)
   Best Sellers and "95 sold" on the cards read this number. The orders routes (Member 3) call:
     addSold(order.items)     when an order is placed
     removeSold(order.items)  when an order is cancelled
   Never throws: a problem here must not stop an order. */
import Product from "../models/Product.js";

async function change(items, sign) {
  try {
    for (const { productId, qty } of items) {
      await Product.updateOne({ _id: productId }, { $inc: { soldCount: sign * qty } });
      if (sign < 0) await Product.updateOne({ _id: productId, soldCount: { $lt: 0 } }, { $set: { soldCount: 0 } }); // never below 0
    }
  } catch (err) {
    console.error("sold count not updated:", err.message);
  }
}

export const addSold = (items) => change(items, 1);
export const removeSold = (items) => change(items, -1);
