/* notifications.routes.js - /api/notifications  (har user sirf APNI notifications dekh/badal sakta hai) */
import { Router } from "express";
import { z } from "zod";
import Notification from "../models/Notification.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { objectId } from "../utils/validators.js";
import { ok, notFound, pageParams } from "../utils/http.js";

const router = Router();
router.use(requireAuth);

const idParams = z.object({ id: objectId });

/* GET /api/notifications?page=1&limit=20&unread=true */
router.get("/", async (req, res) => {
  const { page, limit, skip } = pageParams(req.query, 50);
  const filter = { user: req.user._id };
  if (req.query.unread === "true") filter.read = false;
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.user._id, read: false })
  ]);
  ok(res, { items, total, unread, page, pages: Math.ceil(total / limit) });
});

/* GET /api/notifications/unread-count  (navbar ki ghanti ke liye, halki request) */
router.get("/unread-count", async (req, res) => {
  const unread = await Notification.countDocuments({ user: req.user._id, read: false });
  ok(res, { unread });
});

/* PATCH /api/notifications/read-all */
router.patch("/read-all", async (req, res) => {
  const r = await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
  ok(res, { updated: r.modifiedCount });
});

/* PATCH /api/notifications/:id/read */
router.patch("/:id/read", validate({ params: idParams }), async (req, res) => {
  const n = await Notification.findOneAndUpdate(
    { _id: req.valid.params.id, user: req.user._id }, // user filter = ownership check
    { $set: { read: true } },
    { new: true }
  );
  if (!n) throw notFound("Notification not found");
  ok(res, n);
});

/* DELETE /api/notifications/:id */
router.delete("/:id", validate({ params: idParams }), async (req, res) => {
  const r = await Notification.deleteOne({ _id: req.valid.params.id, user: req.user._id });
  if (!r.deletedCount) throw notFound("Notification not found");
  ok(res, { deleted: true });
});

export default router;
