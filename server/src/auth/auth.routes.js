/* auth.routes.js - /api/auth  (register, login, logout, me, password, google, seller register)
   Legacy file jahan se port kiya: legacy/js/auth.js + core.js ka auth hissa */
import { Router } from "express";
import { z } from "zod";
import crypto from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import User from "../models/User.js";
import env from "../config/env.js";
import { requireAuth, optionalAuth } from "../middleware/auth.js";
import { authLimiter, uploadLimiter } from "../middleware/security.js";
import { validate } from "../middleware/validate.js";
import { email, password, personName, pkPhone, cnic, dateOfBirth } from "../utils/validators.js";
import { ok, badRequest, unauthorized, forbidden, conflict, AppError } from "../utils/http.js";
import { setAuthCookie, clearAuthCookie } from "./tokens.js";
import { afterFailedLogin, lockMinutesLeft } from "./lockout.js";
import { hashPassword, checkPassword, dummyHash } from "./password.js";
import { notify, notifyAdmins } from "../notifications/notify.js";
import { imageUpload, saveImage, deleteImage } from "../uploads/upload.js";

const router = Router();

const registerBody = z.object({
  name: personName,
  email,
  password,
  phone: pkPhone.optional().or(z.literal("").transform(() => undefined))
}).strict();

const loginBody = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(64)
}).strict();

const passwordBody = z.object({
  currentPassword: z.string().min(1, "Enter your current password").max(64),
  newPassword: password
}).strict().refine((b) => b.currentPassword !== b.newPassword, { message: "New password must be different", path: ["newPassword"] });

/* ---------- Shared login logic (buyer/seller aur admin dono) ---------- */
export async function loginWithPassword(emailAddr, plain, { adminOnly }) {
  const user = await User.findOne({ email: emailAddr }).select("+passwordHash +failedLogins +lockUntil +tokenVersion");

  const minutes = lockMinutesLeft(user);
  if (minutes > 0) {
    throw new AppError(429, `Too many wrong attempts. Try again in ${minutes} minute(s).`);
  }

  const valid = await checkPassword(plain, (user && user.passwordHash) || dummyHash());
  if (!user || !user.passwordHash || !valid) {
    if (user) {
      const next = afterFailedLogin(user);
      await User.updateOne({ _id: user._id }, { $set: next });
    }
    throw unauthorized("Email or password is incorrect.");
  }

  // Sahi password - lekin galat darwaza?
  if (adminOnly && user.role !== "admin") throw unauthorized("Email or password is incorrect.");
  if (!adminOnly && user.role === "admin") throw forbidden("Admins must use the admin login page.");
  if (user.status === "blocked") throw forbidden("This account has been blocked. Please contact support.");

  await User.updateOne({ _id: user._id }, { $set: { failedLogins: 0, lockUntil: null, lastLoginAt: new Date() } });
  return user;
}

/* POST /api/auth/register  (buyer account) */
router.post("/register", authLimiter, validate({ body: registerBody }), async (req, res) => {
  const { name, email: em, password: pw, phone } = req.body;
  if (await User.exists({ email: em })) {
    throw conflict("This email is already registered.", { email: "This email is already registered." });
  }
  const user = await User.create({
    name, email: em, phone: phone || "", role: "buyer",
    passwordHash: await hashPassword(pw)
  });
  setAuthCookie(res, user);
  await notify(user._id, "account", `Welcome to Whimsy Potli, ${user.name.split(" ")[0]}! 🎀`, { link: "/products", email: true });
  ok(res, { user }, 201);
});

/* POST /api/auth/register-seller  (multipart: fields + cnicFront + cnicBack photos)
   Seller ki shop details Member 4 ka kaam hai; yahan sirf account + CNIC (private) */
const sellerBody = z.object({
  name: personName,
  email,
  password,
  phone: pkPhone,
  cnic,
  dateOfBirth
}).strict();

router.post(
  "/register-seller",
  authLimiter,
  uploadLimiter,
  imageUpload.fields([{ name: "cnicFront", maxCount: 1 }, { name: "cnicBack", maxCount: 1 }]),
  validate({ body: sellerBody }),
  async (req, res) => {
    const front = req.files && req.files.cnicFront && req.files.cnicFront[0];
    const back = req.files && req.files.cnicBack && req.files.cnicBack[0];
    if (!front || !back) throw badRequest("Please upload both sides of your CNIC.", { cnicFront: !front ? "Required" : undefined, cnicBack: !back ? "Required" : undefined });

    const { name, email: em, password: pw, phone, cnic: cnicNo, dateOfBirth: dob } = req.body;
    if (await User.exists({ email: em })) throw conflict("This email is already registered.", { email: "This email is already registered." });
    if (await User.exists({ "seller.cnic": cnicNo })) throw conflict("A seller account with this CNIC already exists.", { cnic: "Already registered" });

    const cnicFront = await saveImage(front, { folder: "cnic", visibility: "private" });
    const cnicBack = await saveImage(back, { folder: "cnic", visibility: "private" });
    let user;
    try {
      user = await User.create({
        name, email: em, phone, role: "seller",
        passwordHash: await hashPassword(pw),
        seller: { cnic: cnicNo, dateOfBirth: new Date(dob), cnicFront, cnicBack, verification: "pending" }
      });
    } catch (e) {
      await deleteImage(cnicFront, "private");
      await deleteImage(cnicBack, "private");
      throw e;
    }
    setAuthCookie(res, user);
    await notify(user._id, "account", "Your seller account is created. Next: set up your shop and choose a plan.", { link: "/seller/subscription", email: true });
    await notifyAdmins("account", `New seller registered: ${user.name} (${user.email}). CNIC verification pending.`, { link: "/admin/sellers" });
    ok(res, { user }, 201);
  }
);

/* POST /api/auth/login  (buyers + sellers) */
router.post("/login", authLimiter, validate({ body: loginBody }), async (req, res) => {
  const user = await loginWithPassword(req.body.email, req.body.password, { adminOnly: false });
  setAuthCookie(res, user);
  ok(res, { user });
});

/* POST /api/auth/logout  - token version barhao: ye token (agar kisi ne chura bhi liya) bekaar ho jata hai */
router.post("/logout", optionalAuth, async (req, res) => {
  if (req.user) await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  clearAuthCookie(res);
  ok(res, { loggedOut: true });
});

/* GET /api/auth/me  - React app start hote hi yahi pochti hai "kaun logged in hai?" */
router.get("/me", optionalAuth, (req, res) => {
  ok(res, { user: req.user || null });
});

/* PATCH /api/auth/password */
router.patch("/password", authLimiter, requireAuth, validate({ body: passwordBody }), async (req, res) => {
  const user = await User.findById(req.user._id).select("+passwordHash +tokenVersion");
  const valid = user.passwordHash && (await checkPassword(req.body.currentPassword, user.passwordHash));
  if (!valid) throw badRequest("Current password is incorrect.", { currentPassword: "Incorrect password" });
  user.passwordHash = await hashPassword(req.body.newPassword);
  user.tokenVersion = (user.tokenVersion || 0) + 1; // baqi sab devices logout
  user.mustChangePassword = false;
  await user.save();
  setAuthCookie(res, user); // is device par login rahe
  await notify(user._id, "account", "Your password was changed. If this wasn't you, contact support right away.", { email: true });
  ok(res, { user });
});

/* POST /api/auth/google  { credential }  - Google Sign-In (Google Identity Services ka ID token) */
const googleBody = z.object({ credential: z.string().min(20).max(4096) }).strict();
let googleClient = null;

router.post("/google", authLimiter, validate({ body: googleBody }), async (req, res) => {
  if (!env.GOOGLE_CLIENT_ID) throw new AppError(503, "Google sign-in is not set up yet.");
  // Library upar import hoti hai (server start par load). Pehle yahan load hoti thi, to "npm run dev" ka
  // watch mode (khaas kar OneDrive folder mein) login ke beech server restart kar deta tha.
  if (!googleClient) googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);
  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: req.body.credential, audience: env.GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch {
    throw unauthorized("Google sign-in failed. Please try again.");
  }
  if (!payload || !payload.email || !payload.email_verified) throw unauthorized("Your Google email is not verified.");

  const em = payload.email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email: em }] }).select("+googleId +tokenVersion");
  if (user) {
    if (user.role === "admin") throw forbidden("Admins must use the admin login page.");
    if (user.status === "blocked") throw forbidden("This account has been blocked. Please contact support.");
    if (!user.googleId) { user.googleId = payload.sub; }
    user.lastLoginAt = new Date();
    await user.save();
  } else {
    const cleanName = String(payload.name || em.split("@")[0]).replace(/[^A-Za-z .'-]/g, "").trim().slice(0, 60) || "Buyer";
    user = await User.create({
      name: cleanName.length >= 2 ? cleanName : "Buyer",
      email: em,
      role: "buyer",
      googleId: payload.sub,
      // Password nahi hai - random hash taake password login kabhi match na ho
      passwordHash: await hashPassword(crypto.randomBytes(32).toString("hex")),
      lastLoginAt: new Date()
    });
    await notify(user._id, "account", `Welcome to Whimsy Potli, ${user.name.split(" ")[0]}! 🎀`, { link: "/products" });
  }
  setAuthCookie(res, user);
  ok(res, { user });
});

export default router;
