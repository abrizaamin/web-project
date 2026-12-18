# Member 1 — Step-by-step Guide (Roman Urdu)

> Ye guide shuru se aakhir tak hai. Har step ke baad jo "✅ Check" likha hai, woh zaroor dekhna — agar woh na ho to aagay mat jana, neeche **"Masle aur hal"** dekh lo.
> Deadline (PDF): **Sunday 20 Dec 2026** backend ready.

---

## 0) Is zip mein kya hai?

```
web-project/
├── legacy/                ← aap ki purani website (sab files yahan move ho gayi hain, kuch delete nahi hua)
├── server/                ← BACKEND (Express + MongoDB)
│   ├── src/
│   │   ├── config/        env.js (.env check), db.js (MongoDB connect)
│   │   ├── middleware/    auth.js (login/role/owner check), security.js (helmet, CORS, rate limit),
│   │   │                  validate.js (Zod), error.js ({ error: { message, fields } })
│   │   ├── models/        User, Notification, Email, Payment, Setting
│   │   ├── auth/          register, login, logout, me, password, Google, seller register
│   │   ├── users/         profile + saved addresses
│   │   ├── notifications/ notify() helper, email outbox, notification routes
│   │   ├── subscriptions/ plans, payment proof, approve/reject, expiry + reminders
│   │   ├── admin/         admin login, overview, buyers, sellers (CNIC), payments, emails, settings
│   │   ├── uploads/       image upload (public + PRIVATE CNIC/proof)
│   │   ├── seed/          seed.js (admin + demo buyer + demo seller)
│   │   ├── utils/         http.js (ok/AppError), validators.js (phone, CNIC, IBAN, password...)
│   │   ├── app.js         sab routes yahan judte hain
│   │   └── server.js      start file
│   ├── test/              npm test (chhote unit tests)
│   ├── postman/           Postman collection (import karo)
│   ├── API-member1.md     API document
│   └── .env.example       is ki copy banake .env
└── client/                ← FRONTEND (React + Vite)
    ├── src/
    │   ├── lib/api.js                 Axios client (sab members yahi use karein)
    │   ├── context/AuthContext.jsx    login state
    │   ├── components/                Layout (navbar ☰ drawer, footer), Guards, Toast, Feedback, NotificationBell
    │   ├── features/auth/             Login, Signup, Google button
    │   ├── features/profile/          Profile + addresses + password
    │   ├── features/notifications/    Notifications page
    │   ├── features/subscription/     Seller plan + payment proof
    │   ├── features/admin/            Admin login, layout, Overview, Buyers, Sellers, Payments, Email outbox, Settings
    │   ├── pages/                     Home (temporary), NotFound
    │   ├── styles/                    purani CSS (+ member1.css)
    │   ├── App.jsx                    sab routes
    │   └── main.jsx                   entry
    ├── public/images/                 logo + category images
    ├── vite.config.js                 /api → localhost:5000 (proxy)
    └── vercel.json                    deployment rewrite
```

Kahan se kya port hua (PDF ki list):

| Purani file (legacy/) | Nayi jagah |
|---|---|
| js/auth.js | server/src/auth/auth.routes.js + client/src/features/auth/* |
| js/profile.js | server/src/users/users.routes.js + client/src/features/profile/ProfilePage.jsx |
| js/common.js (navbar/footer/drawer) | client/src/components/Layout.jsx |
| js/notifications.js | server/src/notifications/* + client/src/features/notifications/NotificationsPage.jsx |
| html/subscription.html | server/src/subscriptions/* + client/src/features/subscription/SubscriptionPage.jsx |
| admin/admin-login.js | server/src/admin/admin.routes.js (/auth/login) + client/src/features/admin/AdminLogin.jsx |
| core.js (auth + notification hissa) | server/src/middleware/auth.js, notify.js, validators.js, AuthContext.jsx |

---

## 1) Computer par tools install karo (sirf pehli dafa)

1. **Node.js 20 LTS (ya 22 LTS)**: https://nodejs.org → "LTS" download → install (sab default "Next").
2. **Git**: pehle se hai (aap push kar chuke ho).
3. **VS Code**: pehle se hai.
4. **Postman**: https://www.postman.com/downloads/ → install (free account bana lo).

VS Code kholo → upar menu **Terminal → New Terminal** → neeche PowerShell khulega. Likho:

```powershell
node -v
npm -v
```

✅ Check: `v20.x.x` ya `v22.x.x` aur npm ka version dikhe. Agar "not recognized" aaye → VS Code band karke dobara kholo (install ke baad zaroori hai).

---

## 2) MongoDB Atlas (free database) banao

1. https://www.mongodb.com/cloud/atlas/register → Google se sign up.
2. "Create a cluster" → **M0 FREE** → Provider AWS, region **Mumbai (ap-south-1)** (Pakistan ke qareeb) → **Create**.
3. **Database user** banane ka popup aayega:
   - Username: `whimsy_app`
   - Password: "Autogenerate" dabao → **copy karke Notepad mein rakh lo** (ye kisi ko mat bhejna, GitHub par kabhi nahi).
   - **Create Database User**.
4. Left menu → **Network Access** → **Add IP Address** → "Allow access from anywhere" (`0.0.0.0/0`) → Confirm.
   (Render ka IP badalta rehta hai is liye ye chahiye. Hifazat password se hai — password mazboot rakho.)
5. Left menu → **Database** (Clusters) → **Connect** → **Drivers** → string copy karo, kuch aisi:
   `mongodb+srv://whimsy_app:<db_password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority`
6. Is string mein:
   - `<db_password>` ki jagah apna password likho
   - `.mongodb.net/` ke baad database ka naam likho: `whimsy_potli_dev`
   Final: `mongodb+srv://whimsy_app:PASSWORD@cluster0.abcde.mongodb.net/whimsy_potli_dev?retryWrites=true&w=majority`

> Password mein `@ # / :` jaisa symbol ho to woh string tod deta hai. Autogenerate wala password sirf letters/numbers hota hai — wahi use karo.

---

## 3) Apni branch banao aur files repo mein daalo

VS Code terminal mein apne repo folder mein jao:

```powershell
cd "C:\Users\User\OneDrive\Desktop\e-commerence\web-project"
git status
git checkout main
git pull
```

✅ Check: `git status` mein "nothing to commit, working tree clean" ho. Agar aap ki koi change baqi hai to pehle commit kar lo.

Ab nayi branch (PDF rule: har feature ki alag branch):

```powershell
git checkout -b member1/backend-auth
```

### 3a) Purani website ko `legacy/` mein move karo (git mv se — history safe rehti hai)

```powershell
mkdir legacy
git mv index.html legacy/
git mv Readme.md legacy/
git mv admin legacy/
git mv css legacy/
git mv html legacy/
git mv images legacy/
git mv js legacy/
```

✅ Check: `dir` likho → ab root mein sirf `legacy` folder (aur `.git`) ho.

> Agar `git mv` kisi file par "not under version control" bole to woh file abhi commit nahi hui — usay haath se `legacy` mein drag kar do.

### 3b) Zip se naye folders copy karo

1. Zip ko kahin bhi extract karo (Right click → Extract All), e.g. `Downloads\member1`.
2. Extract hue `web-project` folder ke andar se ye cheezein **copy** karo aur apne repo folder (`...\e-commerence\web-project`) mein **paste**:
   - `server` folder
   - `client` folder
   - `README.md`, `MEMBER1-GUIDE.md`, `.gitignore`
3. Zip ka `legacy` folder copy **mat karo** (aap ne 3a mein apna wala move kar diya — woh team ka latest hai).

> `.gitignore` Windows Explorer mein nazar na aaye to: Explorer → View → Show → **Hidden items** on karo.

✅ Check: repo folder mein ab ye hon: `legacy`, `server`, `client`, `README.md`, `MEMBER1-GUIDE.md`, `.gitignore`.

---

## 4) Backend chalao

### 4a) Packages install

```powershell
cd server
npm install
```

Ye 1–2 minute leta hai. ✅ Check: aakhir mein `added XXX packages` aur `server\node_modules` folder ban jaye. (Kuch "warn" aayen to koi baat nahi. "ERR!" aaye to neeche Masle dekho.)

### 4b) `.env` file banao

```powershell
copy .env.example .env
```

Ab VS Code mein `server/.env` kholo aur ye values bharo:

1. **MONGO_URI** = step 2 wali final string.
2. **JWT_SECRET** — terminal mein ye chala kar jo lambi line aaye woh paste karo:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
3. **SEED_ADMIN_PASSWORD** = admin ka mazboot password (8+ chars, bara + chhota harf, number, symbol), e.g. apna khud ka banao.
4. **SEED_DEMO_PASSWORD** = demo buyer/seller ka password (same rule).
5. Baqi (Cloudinary, SMTP, Google) abhi **khaali** chhor do.

Save karo (Ctrl+S).

> ⚠️ `.env` mein asli passwords hain. Ye `.gitignore` mein hai, is liye GitHub par nahi jayegi. Kabhi WhatsApp group mein bhi paste na karo — team ko apni apni `.env` banane do. (PDF: "Never commit .env files, the admin password or demo credentials.")

### 4c) Unit tests

```powershell
npm test
```

✅ Check: `# pass 5` aur `# fail 0`.

### 4d) Seed (shuru ka data)

```powershell
npm run seed
```

✅ Check:
```
✅ MongoDB connected: whimsy_potli_dev
🌱 Seeding...
   + settings (plans, grace days)
   + admin  admin@whimsypotli.pk
   + buyer  buyer@demo.whimsypotli.pk
   + seller seller@demo.whimsypotli.pk
✅ Done.
```
Dobara chalao to "pehle se hai, chhor diya" aayega — ye theek hai.

### 4e) Server start

```powershell
npm run dev
```

✅ Check: `✅ MongoDB connected` aur `🚀 API running on http://localhost:5000`.
Browser mein kholo: http://localhost:5000/api/health → `{"data":{"ok":true,...}}`

Ye terminal **khula rehne do** (server chal raha hai). File save karoge to `--watch` khud restart kar dega.

---

## 5) Frontend chalao

VS Code mein **dusra terminal** kholo (terminal panel mein `+` button):

```powershell
cd "C:\Users\User\OneDrive\Desktop\e-commerence\web-project\client"
npm install
npm run dev
```

✅ Check: `Local: http://localhost:5173/` → browser mein kholo.

Ab ye sab try karo:

| Kya karna hai | Kya hona chahiye |
|---|---|
| ☰ Categories dabao | Drawer khule, Esc se band ho |
| `/profile` kholo (logout halat mein) | Login page par bhej de |
| Login: `buyer@demo.whimsypotli.pk` + SEED_DEMO_PASSWORD | Wapas profile par, navbar mein 🔔 |
| 5 dafa ghalat password | "Too many wrong attempts. Try again in 10 minute(s)." |
| Profile: naam badlo, address add/edit/default/delete | Toast "saved", list update |
| 🔔 → Notifications | "Welcome" notification, Mark all read |
| Sign up naya account | Login ho kar home par |
| Seller login → `/seller/subscription` | 3 plans, payment proof form |
| Screenshot + Transaction ID bhejo | "waiting for admin review" |
| http://localhost:5173/admin/login (admin email + SEED_ADMIN_PASSWORD) | **Pehle password change** page |
| Admin → Payments → View (screenshot) → Approve | Seller ko notification + plan Active |
| Admin → Buyers → Block | Woh buyer foran logout |
| Admin → Sellers → Front/Back (CNIC) | Photo sirf admin ko khulti hai |
| Admin → Email outbox | Har email ka record ("simulated") |
| Admin → Settings → price badlo | Seller page par naya price |

> Seller "Seller Studio" (`/seller/dashboard`) abhi "page wandered off" dikhayega — woh Member 4 banayega.

---

## 6) Postman mein test (PDF "Done" rule)

1. Postman kholo → **Import** → `server/postman/whimsy-potli-member1.postman_collection.json` select karo.
2. Left mein "Whimsy Potli - Member 1 API" aayega. Har request ki body mein `PASTE_...` ko apni value se badlo.
3. Order: **0 - Health** → **1 - Auth → Login** → baqi. Login ke baad Postman cookie `wp_token` khud yaad rakhta hai.
4. Jin requests mein `{{addressId}}`, `{{paymentId}}`, `{{userId}}` hai: pehle List wali request chalao, response se `_id` copy karo → collection par click → **Variables** tab → value paste → Save.
5. File wali requests (CNIC, proof, avatar): Body → form-data → `File` row par "Select files" se koi JPG/PNG chuno (2 MB se kam).
6. Admin requests se pehle **Admin login** chalao (buyer cookie ki jagah admin cookie aa jayegi). Pehli dafa "Please change your admin password first" aaye to **1 - Auth → Change password** chalao.

---

## 7) Commit, push, Pull Request

Pehle dono terminals mein **Ctrl+C** se server band karo (ya teesra terminal kholo). Repo root mein:

```powershell
cd "C:\Users\User\OneDrive\Desktop\e-commerence\web-project"
git status
```

✅ Check (BOHAT ZAROORI): list mein **`.env` nahi hona chahiye**, aur `node_modules` bhi nahi. Agar `.env` dikhe → ruk jao, `.gitignore` sahi jagah (root par) copy nahi hua.

```powershell
git add .
git commit -m "Member 1: MERN structure (legacy/client/server), auth, profile, notifications, subscriptions, admin shell"
git push -u origin member1/backend-auth
```

Phir GitHub par repo kholo → peela banner **"Compare & pull request"** → title likho → **Create pull request** → leader ko review ke liye bolo. Merge hone ke baad:

```powershell
git checkout main
git pull
```

---

## 8) Team ko kya batana hai (PDF: "Member 1 hands those over first")

WhatsApp/Slack par ye message bhej do (code `API-member1.md` mein bhi hai):

**Sab ke liye (backend):**
```js
import { requireAuth, requireRole, requireOwnerOrAdmin } from "../middleware/auth.js";
import { notify } from "../notifications/notify.js";
import { imageUpload, saveImage } from "../uploads/upload.js";
import { ok, badRequest, notFound } from "../utils/http.js";
import { validate } from "../middleware/validate.js";
```
- Apni route file `server/src/<module>/<module>.routes.js` mein banao, phir `app.js` ke "ROUTES" section mein ek line (PR mein mujhe tag karo).
- Response hamesha `ok(res, data)`; error `throw badRequest("message", { field: "msg" })`.
- Express 5 hai: async function mein `throw` karo, `try/catch` + `next(err)` ki zaroorat nahi.

**Sab ke liye (React):**
```js
import api, { getErrorMessage } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../components/Toast.jsx";
import { Loading, ErrorBox, EmptyBox } from "../../components/Feedback.jsx";
```
- `const { data } = await api.get("/products")` — `data` seedha server ka data hai.
- Apne pages `client/src/features/<module>/` mein; route `App.jsx` ke "ROUTES" comment wali jagah (PR se).

**Member 4 (shops):** Shop model ka naam `Shop`, field `owner` (User id) aur `status` (`pending|active|suspended|expired`) rakhna. Payment approve hone par main shop ko `active` aur plan khatam hone par `expired` karta hoon. Public product listing mein sirf `status: "active"` wali shops ke products dikhana. Seller register page `POST /api/auth/register-seller` (multipart) call kare.

**Member 2 (categories):** `GET /api/categories` ka data `[{ slug, name, emoji }]` (ya `{ items: [...] }`) ho to navbar drawer khud use kar lega.

**Member 3 (orders):** Buyer ke saved addresses `GET /api/users/me/addresses`. Order status badle to `notify(order.buyer, "order", "...", { link: "/orders", email: true })`.

---

## 9) Cloudinary (images) — deploy se pehle zaroori

Local par Cloudinary ke baghair images `server/storage/` mein save hoti hain (git mein nahi jaati). Render par disk saaf ho jati hai, is liye deploy se pehle:

1. https://cloudinary.com → free sign up.
2. Dashboard par **Cloud name, API Key, API Secret** dikhenge.
3. `server/.env` mein `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` bharo → server restart.
4. CNIC aur payment screenshots **"private"** type mein upload hote hain — public URL hota hi nahi. Admin ko 5 minute wala signed link milta hai. (PDF: "Keep CNIC photos private.")

---

## 10) Google sign-in (basic login chal jaye tab)

1. https://console.cloud.google.com → naya project "Whimsy Potli".
2. **APIs & Services → OAuth consent screen** → External → app name, support email → Save.
3. **Credentials → Create credentials → OAuth client ID** → Application type **Web application**.
4. **Authorized JavaScript origins**: `http://localhost:5173` (aur baad mein Vercel URL). Redirect URI ki zaroorat nahi.
5. Client ID copy karo:
   - `server/.env` → `GOOGLE_CLIENT_ID=...`
   - `client/.env` (`copy .env.example .env`) → `VITE_GOOGLE_CLIENT_ID=...`
6. Dono restart → Login page par "Sign in with Google" button aa jayega.

Server Google ka token khud verify karta hai (audience + email_verified) — browser par trust nahi karte.

---

## 11) Deployment (PDF: "deploy an empty version early")

### 11a) Backend → Render
1. https://render.com → GitHub se login → **New → Web Service** → apna repo.
2. Settings: **Root Directory** `server` · **Build Command** `npm install` · **Start Command** `npm start` · Instance **Free**.
3. **Environment variables** (Add from .env nahi — haath se):
   - `NODE_ENV` = `production`
   - `MONGO_URI` = Atlas string, lekin database naam `whimsy_potli` (dev se alag)
   - `JWT_SECRET` = **naya** random (dev wala nahi)
   - `CLIENT_ORIGIN` = aap ka Vercel URL, e.g. `https://whimsy-potli.vercel.app`
   - `TRUST_PROXY` = `2`
   - Cloudinary ki teeno values
4. Deploy → URL milega, e.g. `https://whimsy-potli-api.onrender.com` → `/api/health` khol kar check.
5. Production seed: apne computer par `server/.env` mein **temporarily** `MONGO_URI` production wala aur `NODE_ENV=production` karo → `npm run seed -- --force` → phir `.env` wapas dev par.

### 11b) Frontend → Vercel
1. `client/vercel.json` mein `YOUR-RENDER-APP.onrender.com` ko apne Render URL se badlo → commit + push.
2. https://vercel.com → GitHub login → **Add New → Project** → repo → **Root Directory** `client` → Framework **Vite** → Deploy.
3. Vercel URL ko Render ke `CLIENT_ORIGIN` mein daalo (agar pehle nahi dala) → Render "Manual Deploy".

Kyun rewrite? Browser sirf Vercel ka domain dekhta hai, `/api` Vercel aage Render ko bhejta hai → cookie same-site rehti hai, cross-domain cookie ka masla nahi (PDF wala tareeqa).

> Render free server 15 minute khaali rehne par so jata hai — pehli request 30–50 second le sakti hai. Demo se pehle `/api/health` ek dafa khol lena.

---

## 12) Masle aur hal

| Error | Hal |
|---|---|
| `❌ .env file mein ghalti hai: JWT_SECRET must be at least 32 characters` | Step 4b ka command chala kar lambi value daalo |
| `querySrv ENOTFOUND` / `bad auth` | MONGO_URI ghalat: password, cluster naam, ya `<db_password>` replace nahi kiya |
| `Server start failed: ... timed out` / `IP not whitelisted` | Atlas → Network Access → 0.0.0.0/0 add karo; university Wi-Fi port 27017 block kare to mobile hotspot try karo |
| `EADDRINUSE :5000` | Server pehle se chal raha hai — purana terminal band karo, ya `.env` mein `PORT=5001` (phir `client/vite.config.js` mein bhi 5001) |
| React mein "Can't reach the server. Is it running?" | Backend terminal mein `npm run dev` chalao |
| Login ho jata hai lekin refresh par logout | Browser `localhost:5173` par hi kholo (127.0.0.1 nahi); production mein Vercel rewrite zaroori |
| `Request blocked (unknown origin)` | `CLIENT_ORIGIN` mein apna frontend URL bilkul sahi likho (aakhir mein `/` nahi) |
| `npm ERR! code ERESOLVE` | `npm install --legacy-peer-deps` |
| `npm` script disabled (PowerShell execution policy) | PowerShell mein: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` → Y |
| `Please change your admin password first.` | Admin ka pehla login — `/admin/change-password` par naya password |
| Seed: `SEED_ADMIN_PASSWORD .env mein set karo` | Password rule poora nahi — bara/chhota harf, number, symbol, 8+ |

---

## 13) Security — kya kya laga hai (viva mein pooche to)

- **Passwords**: bcrypt (12 rounds) hash; plain kabhi save nahi. Password rule server par Zod se.
- **Login lockout**: 5 ghalat = 10 min lock (per account) + IP rate limit (20 tries / 15 min).
- **User enumeration se bachao**: email na mile tab bhi bcrypt chalta hai, message hamesha "Email or password is incorrect."
- **JWT httpOnly cookie**: JavaScript token parh nahi sakta (XSS se chori nahi). `secure` (HTTPS) production mein, `SameSite=Lax`.
- **Logout / password change / block** → `tokenVersion` barhta hai → purane tokens foran bekaar.
- **CSRF**: SameSite cookie + Origin header check (`originGuard`).
- **Role + ownership server par**: `requireRole`, `requireOwnerOrAdmin`; har notification/address query mein `user: req.user._id`.
- **Input validation**: har route Zod `.strict()` (extra fields reject); `$`/`.` keys body se hata di jati hain (NoSQL injection); regex search escape.
- **helmet** security headers, **CORS** sirf apni site, JSON body 100 KB limit.
- **Uploads**: sirf JPG/PNG/WEBP, 2 MB, file ke **magic bytes** check (naam/mimetype par trust nahi), random file name, CNIC + payment proof **private**.
- **Paisa**: plan price/din server settings se — browser jo bheje us par trust nahi. Approve atomic (double click se double din nahi).
- **Admin**: alag login, pehli login par password change lazmi, 2 ghante token, 30 min idle logout.
- **Secrets**: sab `.env` mein, `.gitignore` mein; seed passwords bhi `.env` se; login page par demo credentials nahi.
- **Errors**: production mein stack trace user ko nahi jata.
- **Emails**: plain text (HTML injection nahi), subject se newlines hata kar (header injection nahi).

---

## 14) Member 1 checklist (PDF) — kya ho gaya, kya baqi

**Backend**
- [x] Server setup, MongoDB connection, error handling, CORS, helmet, rate limits
- [x] Register, login, logout, me, hashed passwords, login lockout
- [x] JWT role & ownership middleware
- [x] Profile & saved addresses
- [x] Notification + email-outbox routes, shared `notify()`
- [x] Subscription plans, payment proof, admin verification, shop live & expiry, reminders
- [x] Image upload middleware (public + private CNIC)
- [x] Seed script (admin, demo buyer, demo seller)
- [x] Postman collection, `.env.example`, one-command start, API document
- [ ] **Aap ko karna hai:** Atlas + Postman mein sab endpoints chala kar test (PDF "Done" rule)
- [ ] **Aap ko karna hai:** Deploy (Render + Vercel) — section 11
- [ ] Google sign-in keys (section 10) — code ready hai

**React**
- [x] Project setup (Vite), routing, layout (navbar, ☰ categories, footer), AuthContext, protected routes
- [x] Login, signup, profile, notification bell & page, toast/loading/error
- [x] Admin shell: admin login, layout, route guard
- [x] Admin pages: Overview, Buyers, Payments, Email outbox, Settings (+ Sellers CNIC verify)
- [ ] Home page ka asli design (legacy/index.html) — team decide kare kis ke paas hai (abhi temporary home)
- [ ] Animations (motion.js) — PDF: sab se aakhir mein

**Plan (20 Dec tak):**
- Aaj / kal: Steps 1–7 (setup, test, PR) + team ko section 8 wala message
- 19 Dec: Cloudinary + Render + Vercel deploy (khaali version)
- 20 Dec: Postman se poora test, API document final, Google sign-in
