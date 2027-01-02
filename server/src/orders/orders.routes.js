import express from "express";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Shop from "../models/Shop.js";
import { requireAuth } from "../middleware/auth.js";
import { notify } from "../notifications/notify.js";
import { sendOrderEmails } from "./order-emails.js";
import { addSold, removeSold } from "../catalog/sold-count.js"; // Member 2: best sellers

const router = express.Router();

// Helper: calculate grouped quote from DB prices
async function buildQuote(rawItems = [], city = "") {
  const productIds = rawItems.map((i) => i.productId).filter(Boolean);
  const products = await Product.find({ _id: { $in: productIds } })
    .populate("shop", "name slug logo city deliveryFee owner")
    .lean();

  const productMap = new Map(products.map((p) => [String(p._id), p]));
  const groupsMap = new Map();
  const flatItems = [];
  const warnings = [];

  for (const item of rawItems) {
    const product = productMap.get(String(item.productId));
    if (!product) {
      warnings.push("One or more items in your cart are no longer available.");
      continue;
    }

    const qty = Math.max(1, Number(item.qty) || 1);
    const stock = Number(product.stock ?? 99);
    const inStock = stock >= qty;
    if (!inStock) {
      warnings.push(`${product.title || product.name || "Item"} has only ${stock} left in stock.`);
    }

    const shopObj = product.shop || product.shopId || {};
    const shopId = String(shopObj._id || product.shop || product.shopId || "");
    const price = Number(product.price || 0);
    const lineTotal = price * qty;
    const image =
      Array.isArray(product.images) && product.images.length > 0
        ? typeof product.images[0] === "string"
          ? product.images[0]
          : product.images[0]?.url || ""
        : "";

    const itemEntry = {
      productId: String(product._id),
      shopId,
      title: product.title || product.name || "Product",
      price,
      qty,
      lineTotal,
      stock,
      inStock,
      image,
      variation: item.variation || {}
    };

    flatItems.push(itemEntry);

    if (!groupsMap.has(shopId)) {
      const baseFee = Number(shopObj.deliveryFee ?? 250);
      groupsMap.set(shopId, {
        shopId,
        shopName: shopObj.name || "Shop",
        shopSlug: shopObj.slug || "",
        shopOwnerId: shopObj.owner || null,
        deliveryCharge: city ? baseFee : null,
        deliveryFee: baseFee,
        subtotal: 0,
        total: 0,
        items: []
      });
    }

    const group = groupsMap.get(shopId);
    group.subtotal += lineTotal;
    group.items.push(itemEntry);
  }

  const shops = Array.from(groupsMap.values()).map((g) => ({
    ...g,
    total: g.subtotal + g.deliveryFee
  }));

  const subtotal = shops.reduce((s, g) => s + g.subtotal, 0);
  const deliveryFee = shops.reduce((s, g) => s + g.deliveryFee, 0);
  const total = subtotal + deliveryFee;

  return {
    shops,
    groups: shops,
    items: flatItems,
    warnings,
    subtotal,
    deliveryCharge: deliveryFee,
    deliveryFee,
    total,
    city
  };
}

// POST /api/orders/quote (public so guests can view cart)
router.post("/quote", async (req, res, next) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const city = String(req.body?.city || "");
    const quote = await buildQuote(items, city);
    return res.json({ data: quote });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders (create order per shop + send notifications)
router.post("/", requireAuth, async (req, res, next) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length === 0) {
      return res.status(400).json({ error: { message: "Cart is empty" } });
    }

    const addr = req.body?.address || req.body?.shippingAddress || {};
    const giftMessage = String(req.body?.giftMessage || "").trim();
    const quote = await buildQuote(items, addr.city || "");
    const buyerId = req.user._id || req.user.id;

    const created = [];
    for (const g of quote.groups) {
      const order = await Order.create({
        buyerId,
        shopId: g.shopId,
        items: g.items.map((it) => ({
          productId: it.productId,
          title: it.title,
          price: it.price,
          qty: it.qty,
          image: it.image,
          variation: it.variation || {}
        })),
        subtotal: g.subtotal,
        deliveryCharge: g.deliveryFee,
        deliveryFee: g.deliveryFee,
        total: g.total,
        address: {
          label: addr.label || "Home",
          fullName: addr.fullName || addr.name || req.user.name || "",
          phone: addr.phone || "",
          street: addr.street || addr.line1 || addr.address || "",
          city: addr.city || "",
          notes: addr.notes || ""
        },
        giftMessage,
        paymentMethod: req.body?.paymentMethod || "cod",
        status: "Placed",
        tracking: {
          courier: "",
          trackingNo: "",
          note: "Your maker is preparing your order."
        },
        timeline: [{ status: "Placed", note: "Order placed" }]
      });

      created.push(order);
      await addSold(order.items);

      // Notify buyer
      await notify(
        buyerId,
        "order",
        `Your order #${order._id} from ${g.shopName} has been placed.`,
        { link: `/tracking/${order._id}` }
      );

      // Notify shop owner
      if (g.shopOwnerId) {
        await notify(
          g.shopOwnerId,
          "order",
          `New order #${order._id} received for ${g.shopName}!`,
          { link: `/orders` }
        );
      }
    }

    // Emails: 1 to the buyer, 1 to the admin(s). Not awaited, so the buyer doesn't wait for Gmail.
    sendOrderEmails(created, quote.groups.map((g) => g.shopName), {
      _id: buyerId, name: req.user.name, email: req.user.email
    });

    return res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/mine (must stay ABOVE /:id)
router.get("/mine", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const orders = await Order.find({ buyerId: userId })
      .populate("shopId", "name slug logo")
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ data: orders });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/:id (tracking page)
router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate("shopId", "name slug logo owner")
      .lean();
    if (!order) {
      return res.status(404).json({ error: { message: "Order not found" } });
    }
    return res.json({ data: order });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/orders/:id/cancel
router.patch("/:id/cancel", requireAuth, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).populate("shopId", "name owner");
    if (!order) {
      return res.status(404).json({ error: { message: "Order not found" } });
    }
    if (!["Placed", "Packed"].includes(order.status)) {
    return res.status(400).json({ error: { message: "Orders that have already been shipped cannot be cancelled." } });
    }

    order.status = "Cancelled";
    order.timeline.push({ status: "Cancelled", note: "Cancelled by buyer" });
    await order.save();
    await removeSold(order.items);

    await notify(
      order.buyerId,
      "order",
      `Your order #${order._id} has been cancelled.`,
      { link: `/orders` }
    );

    if (order.shopId?.owner) {
      await notify(
        order.shopId.owner,
        "order",
        `Order #${order._id} was cancelled by the buyer.`,
        { link: `/orders` }
      );
    }

    return res.json({ data: order });
  } catch (err) {
    next(err);
  }
});

export default router;