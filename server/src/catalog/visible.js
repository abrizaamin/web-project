/* visible.js - What buyers are allowed to see (owner: Member 2).
   Plan rule: only APPROVED products from ACTIVE shops are public. Every public catalog query uses this. */
import Shop from "../models/Shop.js";

/* Mongo filter for public products:  Product.find({ ...(await visibleProductFilter()), category: "crochet" }) */
export async function visibleProductFilter() {
  const shopIds = await Shop.find({ status: "active" }).distinct("_id");
  return { status: "approved", shop: { $in: shopIds } };
}
