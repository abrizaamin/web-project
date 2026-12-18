/* auth.js - Login check, role check aur ownership check (SAB members isko use karenge).

   import { requireAuth, requireRole, requireOwnerOrAdmin, optionalAuth } from "../middleware/auth.js";

   router.get("/mine", requireAuth, ...)                       // koi bhi logged-in user
   router.post("/", requireAuth, requireRole("seller"), ...)    // sirf seller
   router.patch("/:id", requireAuth, requireOwnerOrAdmin(async (req) => (await Product.findById(req.params.id))?.owner), ...)
*/
import User from "../models/User.js";
import { COOKIE_NAME, verifyToken, clearAuthCookie } from "../auth/tokens.js";
import { unauthorized, forbidden, notFound } from "../utils/http.js";

async function userFromRequest(req) {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  if (!token) return null;
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return null; // expired / tampered
  }
  const user = await User.findById(payload.sub).select("+tokenVersion");
  if (!user) return null;
  // Logout ya password change ke baad purane tokens bekaar (tokenVersion barh jata hai)
  if ((user.tokenVersion || 0) !== payload.tv) return null;
  if (user.role !== payload.role) return null;
  return user;
}

/* Login zaroori. req.user mein poora user aa jata hai. */
export async function requireAuth(req, res, next) {
  const user = await userFromRequest(req);
  if (!user) {
    if (req.cookies && req.cookies[COOKIE_NAME]) clearAuthCookie(res);
    throw unauthorized("Please log in to continue.");
  }
  if (user.status === "blocked") {
    clearAuthCookie(res);
    throw forbidden("This account has been blocked. Please contact support.");
  }
  req.user = user;
  next();
}

/* Login ho to req.user, warna null - error nahi (e.g. product page jahan guest bhi aa sakta hai) */
export async function optionalAuth(req, res, next) {
  const user = await userFromRequest(req);
  req.user = user && user.status === "active" ? user : null;
  next();
}

/* Role check: requireRole("admin") ya requireRole("seller", "admin") */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) throw unauthorized();
    if (!roles.includes(req.user.role)) throw forbidden("You don't have permission for this.");
    next();
  };
}

/* Admin jis ka password badalna baqi hai (seed ke baad pehli login) - sirf password change allow */
export function requireFreshAdmin(req, res, next) {
  if (req.user && req.user.role === "admin" && req.user.mustChangePassword) {
    throw forbidden("Please change your admin password first.");
  }
  next();
}

/* Ownership: getOwnerId(req) document ke owner ki id wapas kare. Admin ko hamesha ijazat. */
export function requireOwnerOrAdmin(getOwnerId) {
  return async (req, res, next) => {
    if (!req.user) throw unauthorized();
    if (req.user.role === "admin") return next();
    const ownerId = await getOwnerId(req);
    if (!ownerId) throw notFound();
    if (String(ownerId) !== String(req.user._id)) throw forbidden("This doesn't belong to you.");
    next();
  };
}
