/* tokens.js - JWT banana aur httpOnly cookie mein rakhna.
   httpOnly = browser ka JavaScript cookie parh hi nahi sakta (XSS se token chori nahi hota). */
import jwt from "jsonwebtoken";
import env, { isProd } from "../config/env.js";

export const COOKIE_NAME = "wp_token";
const USER_TTL_SEC = 7 * 24 * 3600;   // buyer/seller: 7 din
const ADMIN_TTL_SEC = 2 * 3600;       // admin: 2 ghante

export function signToken(user) {
  const ttl = user.role === "admin" ? ADMIN_TTL_SEC : USER_TTL_SEC;
  const token = jwt.sign(
    { sub: String(user._id), role: user.role, tv: user.tokenVersion || 0 },
    env.JWT_SECRET,
    { expiresIn: ttl, algorithm: "HS256", issuer: "whimsy-potli" }
  );
  return { token, maxAgeMs: ttl * 1000 };
}

export function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"], issuer: "whimsy-potli" });
}

const cookieOptions = {
  httpOnly: true,
  secure: isProd,         // production mein sirf HTTPS par
  sameSite: "lax",        // dusri site se aane wali POST requests ke saath cookie nahi jaati (CSRF)
  path: "/"
};

export function setAuthCookie(res, user) {
  const { token, maxAgeMs } = signToken(user);
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: maxAgeMs });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions);
}
