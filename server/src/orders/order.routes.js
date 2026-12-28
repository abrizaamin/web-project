import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  quoteSchema,
  createOrderSchema,
  updateStatusSchema,
} from "./order.validation.js";
import {
  quoteOrder,
  createOrder,
  getMyOrders,
  getSellerOrders,
  getOrderById,
  cancelMyOrder,
  updateOrderStatus,
  getAdminOrders,
  adminCancelOrder,
} from "./order.controller.js";

const router = Router();

router.post("/quote", validate(quoteSchema), quoteOrder);
router.post("/", requireAuth, validate(createOrderSchema), createOrder);

router.get("/mine", requireAuth, getMyOrders);
router.get("/seller", requireAuth, requireRole("seller", "admin"), getSellerOrders);

// Admin routes mounted under /api/orders/admin/orders
router.get("/admin/orders", requireAuth, requireRole("admin"), getAdminOrders);
router.patch("/admin/orders/:id/cancel", requireAuth, requireRole("admin"), adminCancelOrder);

router.get("/:id", requireAuth, getOrderById);
router.patch("/:id/cancel", requireAuth, cancelMyOrder);
router.patch("/:id/status", requireAuth, requireRole("seller", "admin"), validate(updateStatusSchema), updateOrderStatus);

export default router;