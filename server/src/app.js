/* app.js - Express app: security middleware + sab routes yahan judte hain.
   DUSRE MEMBERS apne routes yahan "ROUTES" section mein ek line se jodenge (Member 1 se PR review). */

import shopRoutes from "./shops/shops.routes.js";
import productRoutes from "./products/products.routes.js";
import categoryRoutes from "./categories/categories.routes.js";
import publicProductRoutes from "./catalog/products.public.routes.js";
import publicShopRoutes from "./catalog/shops.public.routes.js";
import wishlistRoutes from "./wishlist/wishlist.routes.js";
import reviewRoutes from "./reviews/reviews.routes.js";
import plannerRoutes from "./planner/planner.routes.js";
import orderRoutes from "./orders/orders.routes.js";

import express from "express";
import cookieParser from "cookie-parser";
import env, { isProd, hasCloudinary } from "./config/env.js";
import { helmetMiddleware, corsMiddleware, originGuard, apiLimiter, sanitizeInput } from "./middleware/security.js";
import { notFoundHandler, errorHandler } from "./middleware/error.js";
import { PUBLIC_DIR } from "./uploads/upload.js";

import authRoutes from "./auth/auth.routes.js";
import userRoutes from "./users/users.routes.js";
import notificationRoutes from "./notifications/notifications.routes.js";
import subscriptionRoutes from "./subscriptions/subscriptions.routes.js";
import adminRoutes from "./admin/admin.routes.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", env.TRUST_PROXY); // kitne proxies ke peeche hain (Render = 1, Vercel rewrite + Render = 2) - rate limit ko asli IP mile

app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));
app.use(cookieParser());
app.use(sanitizeInput);

// Local development mein public images (Cloudinary na ho to)
if (!hasCloudinary) {
  app.use("/uploads", express.static(PUBLIC_DIR, { dotfiles: "deny", index: false, maxAge: "7d" }));
}

app.get("/api/health", (req, res) => res.json({ data: { ok: true, env: isProd ? "production" : "development", time: new Date().toISOString() } }));

app.use("/api", apiLimiter, originGuard);

/* ======================= ROUTES ======================= */
// Member 1
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/admin", adminRoutes);
// Member 2
app.use("/api/categories", categoryRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/planner", plannerRoutes);
app.use("/api/orders", orderRoutes);
// Member 4
app.use("/api/shops", shopRoutes);
app.use("/api/products", productRoutes);
// Member 2: public pages - must stay AFTER Member 4 (/me, /mine and /admin come first)
app.use("/api/shops", publicShopRoutes);
app.use("/api/products", publicProductRoutes);
/* ===================================================== */

app.use("/api", notFoundHandler);
app.use(errorHandler);

export default app;
