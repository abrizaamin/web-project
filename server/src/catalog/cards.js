/* cards.js - The data one product CARD needs, in one place (owner: Member 2).
   Used by the products page, shop page, wishlist and "You may also like". */
import Product from "../models/Product.js";

export const CARD_FIELDS = "title price stock soldCount images category subCategory shop readyInDays isBakingItem ratingAvg ratingCount variations createdAt";
// Never send the whole shop: it also holds the seller's CNIC and bank details
export const CARD_SHOP = { path: "shop", select: "name slug city logo" };

/* Load cards in the same order as the ids */
export async function cardsInOrder(ids) {
  const items = await Product.find({ _id: { $in: ids } }).select(CARD_FIELDS).populate(CARD_SHOP).lean();
  const byId = new Map(items.map((p) => [String(p._id), p]));
  return ids.map((id) => byId.get(String(id))).filter(Boolean);
}
