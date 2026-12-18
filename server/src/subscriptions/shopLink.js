/* shopLink.js - Subscription se shop ka status badalna.
   Shop model MEMBER 4 ka hai. Hum us ki file ko touch nahi karte - sirf ye "contract" chahiye:
     Shop model ka naam "Shop", field  owner: ObjectId (User)  aur  status: pending|active|suspended|expired
   Jab tak Member 4 ka model nahi bana, ye functions chup chaap kuch nahi karte. */
import mongoose from "mongoose";

function ShopModel() {
  return mongoose.models.Shop || null;
}

/* Payment approve -> shop live (suspended shop ko admin hi wapas laata hai, yahan se nahi) */
export async function makeSellerShopsLive(sellerId) {
  const Shop = ShopModel();
  if (!Shop) return 0;
  const r = await Shop.updateMany({ owner: sellerId, status: { $in: ["pending", "expired"] } }, { $set: { status: "active" } });
  return r.modifiedCount || 0;
}

/* Plan + grace khatam -> shop expired (products public listing se hat jayenge - Member 4 ki query status:"active" dekhe) */
export async function expireSellerShops(sellerIds) {
  const Shop = ShopModel();
  if (!Shop || !sellerIds.length) return 0;
  const r = await Shop.updateMany({ owner: { $in: sellerIds }, status: "active" }, { $set: { status: "expired" } });
  return r.modifiedCount || 0;
}
