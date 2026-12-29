import mongoose from "mongoose";
import Order from "./order.model.js";
import Product from "../models/Product.js";
import Shop from "../models/Shop.js";
import { notify } from "../notifications/notify.js";

const STATUS_FLOW = {
  Placed: 0,
  Packed: 1,
  Shipped: 2,
  Delivered: 3,
};

const DELIVERY_LAHORE = 200;
const DELIVERY_OUTSIDE = 350;

function getDeliveryCharge(shop, city) {
  const cityLower = String(city || "").trim().toLowerCase();

  if (Array.isArray(shop?.deliveryCities)) {
    const match = shop.deliveryCities.find(
      (entry) => String(entry?.city || entry?.name || "").trim().toLowerCase() === cityLower
    );
    if (match && typeof match.fee === "number") return match.fee;
    if (match && typeof match.charge === "number") return match.charge;
  } else if (shop?.deliveryCities && typeof shop.deliveryCities === "object") {
    const key = Object.keys(shop.deliveryCities).find((k) => k.trim().toLowerCase() === cityLower);
    if (key && typeof shop.deliveryCities[key] === "number") return shop.deliveryCities[key];
  }

  return cityLower === "lahore" ? DELIVERY_LAHORE : DELIVERY_OUTSIDE;
}

function isBakingProduct(product, shop) {
  if (typeof product.isBakingItem === "boolean") return product.isBakingItem;
  const cat = String(product.category || shop?.category || "").toLowerCase();
  return Boolean(product.isBaking || product.lahoreOnly || cat.includes("bak"));
}

function isProductApproved(product) {
  if (typeof product.status === "string") return product.status.toLowerCase() === "approved";
  if (typeof product.isApproved === "boolean") return product.isApproved;
  return true;
}

function isShopActive(shop) {
  if (!shop) return false;
  if (typeof shop.status === "string") {
    return ["active", "live", "approved"].includes(shop.status.toLowerCase());
  }
  if (typeof shop.isActive === "boolean") return shop.isActive;
  if (typeof shop.isLive === "boolean") return shop.isLive;
  return true;
}

async function buildShopGroups(items, city, session = null) {
  const cityLower = String(city || "").trim().toLowerCase();
  const productIds = [...new Set(items.map((i) => i.productId))];

  const q = Product.find({ _id: { $in: productIds } });
  if (session) q.session(session);
  const products = await q;

  const productMap = new Map(products.map((p) => [String(p._id), p]));
  const shopIds = [...new Set(products.map((p) => String(p.shopId || p.shop)))];

  const sq = Shop.find({ _id: { $in: shopIds } });
  if (session) sq.session(session);
  const shops = await sq;
  const shopMap = new Map(shops.map((s) => [String(s._id), s]));

  const groups = new Map();

  for (const reqItem of items) {
    const product = productMap.get(String(reqItem.productId));
    if (!product) {
      const err = new Error("One or more products no longer exist.");
      err.status = 404;
      throw err;
    }

    if (!isProductApproved(product)) {
      const err = new Error(`"${product.name || product.title}" is not approved for sale.`);
      err.status = 400;
      throw err;
    }

    const shopId = String(product.shopId || product.shop);
    const shop = shopMap.get(shopId);

    if (!isShopActive(shop)) {
      const err = new Error(`"${shop?.name || "This shop"}" is not currently active.`);
      err.status = 400;
      throw err;
    }

    const baking = isBakingProduct(product, shop);
    if (baking && cityLower !== "lahore") {
      const err = new Error(`"${product.name || product.title}" can only be delivered within Lahore.`);
      err.status = 400;
      throw err;
    }

    if (typeof product.stock === "number" && product.stock < reqItem.qty) {
      const err = new Error(`Only ${product.stock} left in stock for "${product.name || product.title}".`);
      err.status = 400;
      throw err;
    }

    if (!groups.has(shopId)) {
      groups.set(shopId, { shopId, shop, items: [], subtotal: 0 });
    }

    const price = Number(product.price || 0);
    const group = groups.get(shopId);
    group.items.push({
      productId: product._id,
      name: product.name || product.title || "Item",
      price,
      qty: reqItem.qty,
      image: product.images?.[0] || product.image || "",
      color: reqItem.color || "",
      size: reqItem.size || "",
      notes: reqItem.notes || "",
      isBaking: baking,
    });
    group.subtotal += price * reqItem.qty;
  }

  return Array.from(groups.values());
}

export async function quoteOrder(req, res, next) {
  try {
    const { items, city } = req.body;
    const groups = await buildShopGroups(items, city);

    const shops = groups.map((g) => {
      const deliveryCharge = getDeliveryCharge(g.shop, city);
      return {
        shopId: g.shopId,
        shopName: g.shop?.name || "Shop",
        items: g.items,
        subtotal: g.subtotal,
        deliveryCharge,
        total: g.subtotal + deliveryCharge,
      };
    });

    const subtotal = shops.reduce((sum, s) => sum + s.subtotal, 0);
    const deliveryCharge = shops.reduce((sum, s) => sum + s.deliveryCharge, 0);

    return res.json({ data: { shops, subtotal, deliveryCharge, total: subtotal + deliveryCharge } });
  } catch (err) {
    return next(err);
  }
}

export async function createOrder(req, res, next) {
  const session = await mongoose.startSession();
  try {
    const { items, address, giftMessage, paymentMethod } = req.body;
    let createdOrders = [];

    await session.withTransaction(async () => {
      const groups = await buildShopGroups(items, address.city, session);

      for (const g of groups) {
        const deliveryCharge = getDeliveryCharge(g.shop, address.city);

        for (const item of g.items) {
          const updated = await Product.findOneAndUpdate(
            { _id: item.productId, stock: { $gte: item.qty } },
            { $inc: { stock: -item.qty, soldCount: item.qty } },
            { new: true, session }
          );
          if (!updated) {
            const err = new Error(`Insufficient stock for "${item.name}".`);
            err.status = 400;
            throw err;
          }
        }

        const [order] = await Order.create(
          [
            {
              userId: req.user._id || req.user.id,
              shopId: g.shopId,
              items: g.items,
              address: {
                fullName: address.fullName || req.user.name || "",
                phone: address.phone,
                city: address.city,
                street: address.street,
              },
              giftMessage,
              paymentMethod: String(paymentMethod || "cod").toLowerCase(),
              paymentStatus: "Pending",
              subtotal: g.subtotal,
              deliveryCharge,
              total: g.subtotal + deliveryCharge,
              status: "Placed",
              statusHistory: [
                {
                  status: "Placed",
                  note: "Order placed",
                  changedBy: req.user._id || req.user.id,
                },
              ],
            },
          ],
          { session }
        );
        createdOrders.push(order);
      }
    });

    for (const order of createdOrders) {
      try {
        await notify?.(
          order.userId,
          "order",
          `Your order #${String(order._id).slice(-6)} has been placed.`
        );
      } catch {
        // Notification failure should not fail order creation
      }
    }

    return res.status(201).json({ data: createdOrders });
  } catch (err) {
    return next(err);
  } finally {
    await session.endSession();
  }
}

export async function getMyOrders(req, res, next) {
  try {
    const filter = { userId: req.user._id || req.user.id };
    if (req.query.status && req.query.status !== "All") {
      filter.status = req.query.status;
    }
    const orders = await Order.find(filter)
      .populate("shopId", "name logo city")
      .sort({ createdAt: -1 });
    return res.json({ data: orders });
  } catch (err) {
    return next(err);
  }
}

export async function getSellerOrders(req, res, next) {
  try {
    const sellerId = req.user._id || req.user.id;
    const shops = await Shop.find({ $or: [{ ownerId: sellerId }, { owner: sellerId }, { userId: sellerId }] }).select("_id");
    const shopIds = shops.map((s) => s._id);

    const filter = { shopId: { $in: shopIds } };
    if (req.query.status && req.query.status !== "All") {
      filter.status = req.query.status;
    }

    const orders = await Order.find(filter)
      .populate("userId", "name email")
      .sort({ createdAt: -1 });
    return res.json({ data: orders });
  } catch (err) {
    return next(err);
  }
}

export async function getOrderById(req, res, next) {
  try {
    const order = await Order.findById(req.params.id).populate("shopId", "name ownerId owner userId city");
    if (!order) {
      return res.status(404).json({ error: { message: "Order not found" } });
    }

    const userId = String(req.user._id || req.user.id);
    const isBuyer = String(order.userId) === userId;
    const isAdmin = req.user.role === "admin";
    const shopOwnerId = String(order.shopId?.ownerId || order.shopId?.owner || order.shopId?.userId || "");
    const isSeller = shopOwnerId === userId;

    if (!isBuyer && !isSeller && !isAdmin) {
      return res.status(403).json({ error: { message: "You do not have permission to view this order" } });
    }

    return res.json({ data: order });
  } catch (err) {
    return next(err);
  }
}

export async function cancelMyOrder(req, res, next) {
  const session = await mongoose.startSession();
  try {
    const userId = req.user._id || req.user.id;
    let updatedOrder = null;

    await session.withTransaction(async () => {
      updatedOrder = await Order.findOneAndUpdate(
        { _id: req.params.id, userId, status: "Placed" },
        {
          $set: { status: "Cancelled" },
          $push: {
            statusHistory: { status: "Cancelled", note: "Cancelled by buyer", changedBy: userId },
          },
        },
        { new: true, session }
      );

      if (!updatedOrder) {
        const err = new Error("Order cannot be cancelled (it may already be packed or cancelled).");
        err.status = 400;
        throw err;
      }

      for (const item of updatedOrder.items) {
        await Product.findByIdAndUpdate(
          item.productId,
          { $inc: { stock: item.qty, soldCount: -item.qty } },
          { session }
        );
      }
    });

    return res.json({ data: updatedOrder });
  } catch (err) {
    return next(err);
  } finally {
    await session.endSession();
  }
}

export async function updateOrderStatus(req, res, next) {
  try {
    const sellerId = req.user._id || req.user.id;
    const { status, tracking } = req.body;

    const shops = await Shop.find({ $or: [{ ownerId: sellerId }, { owner: sellerId }, { userId: sellerId }] }).select("_id");
    const shopIds = shops.map((s) => String(s._id));

    const order = await Order.findOne({ _id: req.params.id, shopId: { $in: shopIds } });
    if (!order) {
      return res.status(404).json({ error: { message: "Order not found in your shop" } });
    }

    if (order.status === "Cancelled" || order.status === "Delivered") {
      return res.status(400).json({ error: { message: `Order is already ${order.status}.` } });
    }

    if (STATUS_FLOW[status] <= STATUS_FLOW[order.status]) {
      return res.status(400).json({
        error: { message: `Cannot move order from "${order.status}" to "${status}".` },
      });
    }

    order.status = status;
    if (tracking) {
      order.tracking = {
        courier: tracking.courier ?? order.tracking.courier,
        trackingNo: tracking.trackingNo ?? order.tracking.trackingNo,
        note: tracking.note ?? order.tracking.note,
      };
    }
    order.statusHistory.push({
      status,
      note: tracking?.note || `Marked as ${status}`,
      changedBy: sellerId,
    });

    await order.save();
    return res.json({ data: order });
  } catch (err) {
    return next(err);
  }
}

export async function getAdminOrders(req, res, next) {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== "All") {
      filter.status = req.query.status;
    }
    if (req.query.shopId) {
      filter.shopId = req.query.shopId;
    }

    const orders = await Order.find(filter)
      .populate("userId", "name email")
      .populate("shopId", "name city")
      .sort({ createdAt: -1 });
    return res.json({ data: orders });
  } catch (err) {
    return next(err);
  }
}

export async function adminCancelOrder(req, res, next) {
  const session = await mongoose.startSession();
  try {
    const adminId = req.user._id || req.user.id;
    let updatedOrder = null;

    await session.withTransaction(async () => {
      updatedOrder = await Order.findOneAndUpdate(
        { _id: req.params.id, status: { $in: ["Placed", "Packed", "Shipped"] } },
        {
          $set: { status: "Cancelled" },
          $push: {
            statusHistory: { status: "Cancelled", note: "Dispute cancelled by admin", changedBy: adminId },
          },
        },
        { new: true, session }
      );

      if (!updatedOrder) {
        const err = new Error("Order is already Delivered or Cancelled.");
        err.status = 400;
        throw err;
      }

      for (const item of updatedOrder.items) {
        await Product.findByIdAndUpdate(
          item.productId,
          { $inc: { stock: item.qty, soldCount: -item.qty } },
          { session }
        );
      }
    });

    return res.json({ data: updatedOrder });
  } catch (err) {
    return next(err);
  } finally {
    await session.endSession();
  }
}