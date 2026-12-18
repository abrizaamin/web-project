# Whimsy Potli API — Member 1 endpoints

Base URL (local): `http://localhost:5000` · React se: `/api/...` (Vite proxy / Vercel rewrite)

**Rules (sab members):** har route `/api` se shuru · success `{ "data": ... }` · error `{ "error": { "message", "fields" } }` · paisa whole PKR · ids = Mongo `_id` · login cookie `wp_token` (httpOnly) khud jaati hai — React mein `withCredentials: true`.

Auth levels: **public** · **user** (koi bhi login) · **seller** · **admin**

## Auth — `/api/auth`
| Method | Path | Who | Body | Returns |
|---|---|---|---|---|
| POST | /register | public | `name, email, password, phone?` | `{ user }` + cookie (201) |
| POST | /register-seller | public | multipart: `name, email, password, phone, cnic, dateOfBirth, cnicFront(img), cnicBack(img)` | `{ user }` + cookie (201) |
| POST | /login | public | `email, password` | `{ user }` + cookie. 5 ghalat = 10 min lock (429) |
| POST | /logout | any | – | `{ loggedOut: true }` |
| GET | /me | any | – | `{ user }` ya `{ user: null }` |
| PATCH | /password | user | `currentPassword, newPassword` | `{ user }` (baqi devices logout) |
| POST | /google | public | `credential` (Google ID token) | `{ user }` + cookie |

Password rule: 8–64 chars, bara + chhota harf, number, symbol. Phone: `03XXXXXXXXX`. CNIC: `12345-1234567-1`.

## Profile — `/api/users`
| Method | Path | Who | Body |
|---|---|---|---|
| GET | /me | user | – |
| PATCH | /me | user | `name?, phone?` |
| POST | /me/avatar | user | multipart `avatar` (jpg/png/webp ≤ 2 MB) |
| GET | /me/addresses | user | – |
| POST | /me/addresses | user | `label, fullName, phone, line1, city, province?, postalCode?, isDefault?` (max 5) |
| PUT | /me/addresses/:addressId | user | same as above |
| PATCH | /me/addresses/:addressId/default | user | – |
| DELETE | /me/addresses/:addressId | user | – |

## Notifications — `/api/notifications` (sirf apni)
| Method | Path | Returns |
|---|---|---|
| GET | /?page=&limit=&unread=true | `{ items, total, unread, page, pages }` |
| GET | /unread-count | `{ unread }` |
| PATCH | /:id/read | notification |
| PATCH | /read-all | `{ updated }` |
| DELETE | /:id | `{ deleted: true }` |

### Shared helper (dusre members ke liye)
```js
import { notify } from "../notifications/notify.js";
await notify(userId, "order", "Your order WP-1042 was shipped 🚚", { link: "/orders", email: true });
```
types: `account | order | payment | subscription | shop | product | review | system`. Kabhi throw nahi karta.

### Auth middleware (dusre members ke liye)
```js
import { requireAuth, requireRole, requireOwnerOrAdmin, optionalAuth } from "../middleware/auth.js";
router.post("/", requireAuth, requireRole("seller"), handler);
router.patch("/:id", requireAuth, requireOwnerOrAdmin(async (req) => (await Product.findById(req.params.id))?.owner), handler);
```
`req.user` = logged-in user (Mongoose document).

### Upload helper
```js
import { imageUpload, saveImage } from "../uploads/upload.js";
router.post("/", requireAuth, imageUpload.array("images", 4), async (req, res) => {
  const saved = await Promise.all(req.files.map((f) => saveImage(f, { folder: "products" })));
  const urls = saved.map((s) => s.url);
});
```

## Subscriptions — `/api/subscriptions`
| Method | Path | Who | Body / Returns |
|---|---|---|---|
| GET | /plans | public | `{ plans, graceDays, paymentAccounts }` |
| GET | /me | seller | `{ state: unpaid/active/grace/expired, paidUntil, daysLeft, graceEndsAt, plan, payments, hasPending }` |
| POST | /payments | seller | multipart `plan (monthly/quarterly/yearly), method (bank/easypaisa/jazzcash), transactionRef, proof(img)` |

Price aur din hamesha server ki settings se (Rs 2500 / 30d, Rs 7000 / 90d, Rs 25000 / 365d). Renewal purani expiry ke baad se judta hai. Grace 3 din. Har ghante job: reminders (3 din pehle) + expiry (shop `expired`).

**Member 4 ke saath contract:** Shop model ka naam `Shop`, fields `owner` (User id) aur `status` (`pending|active|suspended|expired`). Payment approve → shop `active`; plan + grace khatam → `expired`.

## Admin — `/api/admin` (admin only; pehli login par password change lazmi)
| Method | Path | Body / Query |
|---|---|---|
| POST | /auth/login | `email, password` → `{ user, mustChangePassword }` |
| GET | /overview | counts, subscriptionRevenue, recentPayments, expiringSoon |
| GET | /users | `?role=buyer|seller&q=&status=&page=` |
| PATCH | /users/:id/status | `status: active|blocked, reason?` |
| GET | /sellers/:id/cnic/:side | side = front/back (private image, 5-min link) |
| PATCH | /sellers/:id/verification | `decision: approved|rejected, note?` |
| GET | /payments | `?status=pending|approved|rejected&page=` |
| GET | /payments/:id/proof | private image |
| POST | /payments/:id/approve | – |
| POST | /payments/:id/reject | `reason` |
| POST | /subscriptions/run-check | job abhi chalao |
| GET | /emails | `?status=&q=&page=` |
| GET | /settings | – |
| PUT | /settings | `plans?, graceDays?, reminderDays?, paymentAccounts?, supportEmail?` |

## Health
`GET /api/health` → `{ data: { ok: true } }`
