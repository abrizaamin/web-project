/* users.routes.js - /api/users/me  (profile, avatar, saved addresses)
   Legacy: legacy/js/profile.js */
import { Router } from "express";
import { z } from "zod";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { uploadLimiter } from "../middleware/security.js";
import { validate } from "../middleware/validate.js";
import { personName, pkPhone, address, objectId } from "../utils/validators.js";
import { ok, badRequest, notFound } from "../utils/http.js";
import { imageUpload, saveImage } from "../uploads/upload.js";

const router = Router();
router.use(requireAuth);

const MAX_ADDRESSES = 5;

/* GET /api/users/me */
router.get("/me", (req, res) => ok(res, { user: req.user }));

/* PATCH /api/users/me  { name?, phone? }  - email/role yahan se KABHI nahi badalte */
const profileBody = z.object({
  name: personName.optional(),
  phone: pkPhone.optional().or(z.literal(""))
}).strict();

router.patch("/me", validate({ body: profileBody }), async (req, res) => {
  const update = {};
  if (req.body.name !== undefined) update.name = req.body.name;
  if (req.body.phone !== undefined) update.phone = req.body.phone;
  const user = await User.findByIdAndUpdate(req.user._id, { $set: update }, { new: true, runValidators: true });
  ok(res, { user });
});

/* POST /api/users/me/avatar  (multipart field: avatar) */
router.post("/me/avatar", uploadLimiter, imageUpload.single("avatar"), async (req, res) => {
  if (!req.file) throw badRequest("Please choose an image.");
  const saved = await saveImage(req.file, { folder: "avatars", visibility: "public" });
  const user = await User.findByIdAndUpdate(req.user._id, { $set: { avatarUrl: saved.url } }, { new: true });
  ok(res, { user });
});

/* ---------- Saved addresses ---------- */
const addrParams = z.object({ addressId: objectId });

router.get("/me/addresses", (req, res) => ok(res, { addresses: req.user.addresses || [] }));

router.post("/me/addresses", validate({ body: address }), async (req, res) => {
  const user = await User.findById(req.user._id);
  if (user.addresses.length >= MAX_ADDRESSES) throw badRequest(`You can save up to ${MAX_ADDRESSES} addresses.`);
  const makeDefault = req.body.isDefault || user.addresses.length === 0;
  if (makeDefault) user.addresses.forEach((a) => { a.isDefault = false; });
  user.addresses.push({ ...req.body, isDefault: makeDefault });
  await user.save();
  ok(res, { addresses: user.addresses }, 201);
});

router.put("/me/addresses/:addressId", validate({ params: addrParams, body: address }), async (req, res) => {
  const user = await User.findById(req.user._id);
  const a = user.addresses.id(req.valid.params.addressId); // sirf APNE addresses mein dhoondta hai
  if (!a) throw notFound("Address not found");
  const keepDefault = a.isDefault;
  if (req.body.isDefault) user.addresses.forEach((x) => { x.isDefault = false; });
  a.set({ ...req.body, isDefault: req.body.isDefault || keepDefault });
  await user.save();
  ok(res, { addresses: user.addresses });
});

router.patch("/me/addresses/:addressId/default", validate({ params: addrParams }), async (req, res) => {
  const user = await User.findById(req.user._id);
  const a = user.addresses.id(req.valid.params.addressId);
  if (!a) throw notFound("Address not found");
  user.addresses.forEach((x) => { x.isDefault = String(x._id) === String(a._id); });
  await user.save();
  ok(res, { addresses: user.addresses });
});

router.delete("/me/addresses/:addressId", validate({ params: addrParams }), async (req, res) => {
  const user = await User.findById(req.user._id);
  const a = user.addresses.id(req.valid.params.addressId);
  if (!a) throw notFound("Address not found");
  const wasDefault = a.isDefault;
  a.deleteOne();
  if (wasDefault && user.addresses.length) user.addresses[0].isDefault = true;
  await user.save();
  ok(res, { addresses: user.addresses });
});

export default router;
