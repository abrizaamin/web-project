/* security.js - helmet, CORS, rate limits, origin check aur input cleaning */
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { allowedOrigins, isProd } from "../config/env.js";

export const helmetMiddleware = helmet({
  // API sirf JSON bhejti hai; images dusri site (React) par dikhengi is liye cross-origin allow
  crossOriginResourcePolicy: { policy: "cross-origin" }
});

export const corsMiddleware = cors({
  origin(origin, cb) {
    // Postman / server-to-server requests mein Origin nahi hota - unhein allow karo
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    return cb(null, false); // CORS header nahi lagega, browser block kar dega
  },
  credentials: true, // cookie bhejne ke liye zaroori
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: ["Content-Type"],
  maxAge: 600
});

/* CSRF se bachao: cookie wali API par koi dusri website form/JS se POST na kar sake.
   Browser hamesha Origin header bhejta hai - agar woh hamari list mein nahi to 403. */
export function originGuard(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("origin");
  if (!origin) return next(); // Postman/curl (browser nahi) - cookie SameSite=Lax waise bhi bachata hai
  const host = `${req.protocol}://${req.get("host")}`;
  if (allowedOrigins.includes(origin) || origin === host) return next();
  return res.status(403).json({ error: { message: "Request blocked (unknown origin)." } });
}

const limitMessage = (msg) => ({ error: { message: msg } });

/* Har IP: 15 minute mein 500 API requests */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isProd ? 500 : 5000,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: limitMessage("Too many requests. Please slow down and try again shortly.")
});

/* Login / register / password: 15 minute mein 20 tries per IP */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: limitMessage("Too many attempts. Please wait 15 minutes and try again.")
});

/* Uploads: 1 ghante mein 30 */
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: limitMessage("Too many uploads. Please try again later.")
});

/* req.body / req.params se "$" ya "." wali keys hata do (MongoDB operator injection).
   Note: Express 5 mein req.query read-only hai, is liye query values hum Zod se validate karte hain. */
function clean(value, depth = 0) {
  if (depth > 10) return undefined;
  if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1));
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith("$") || k.includes(".") || k === "__proto__" || k === "constructor" || k === "prototype") continue;
      out[k] = clean(v, depth + 1);
    }
    return out;
  }
  return value;
}

export function sanitizeInput(req, res, next) {
  if (req.body && typeof req.body === "object") req.body = clean(req.body);
  next();
}
