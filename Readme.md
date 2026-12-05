# Whimsy Potli — Handmade Marketplace (Phase 1: Frontend)

Pure HTML/CSS/JavaScript. No framework. Data browser ke `localStorage` mein rehta hai (Phase 2 mein backend aayega).

## Kaise chalayein (VS Code)
1. Folder VS Code mein kholein (`File → Open Folder → web-project`).
2. Extension **Live Server** install karein (Ritwick Dey).
3. `index.html` par right-click → **Open with Live Server**. Site `http://127.0.0.1:5500` par khulegi.
   (Chrome mein double-click se bhi chal jati hai, lekin Live Server behtar hai.)
4. Agar pehle purana version chalaya tha to ek dafa Admin → Settings → **Reset demo data** kar dein,
   ya browser DevTools → Application → Local Storage → Clear.

## Demo accounts
| Role | Kahan login | Email | Password |
|---|---|---|---|
| Buyer | `html/login.html` | buyer@test.com | Buyer@123 |
| Seller (approved, shop s1) | `html/login.html` | seller@test.com | Seller@123 |
| Admin | **`admin/index.html`** (alag page) | admin@whimsypotli.pk | Admin@12345 → pehli login par naya password lazmi |

Admin panel ka public site par koi link nahi hai. Seedha `admin/index.html` kholein.

## Folder structure
```
index.html            Home (search, best sellers, shops, top rated, recently viewed)
html/                 Buyer + seller pages
  featured-products   Catalog + filters        product.html     Product detail + reviews
  shop.html           Single shop              featured-shops   All makers
  wishlist.html  NEW  Wishlist                 orders.html      Order history (tabs, cancel, buy again)
  seller-register.html NEW  4-step seller signup (CNIC, bank)   dashboard/shop-setup/product-form/...  Seller Studio
admin/          NEW   Separate admin panel (own login, own CSS/JS)
js/core.js      NEW   Shared foundation: security, storage, auth, cart, wishlist, reviews, best-selling
css/features.css NEW  Styles for new components
```
**Script order har page par:** `data.js → core.js → catalog.js → common.js → page.js`. Is order ko mat badlein.

## Kya fix / add hua
**Bugs fixed**
- Shop page aur home par shops/products khaali aate the (`getProducts` baad mein load hota tha).
- Order history page crash (`escapeHtml` defined nahi tha). Order confirmation bhi.
- Navbar/links `products.html` par jaate the jo exist nahi karta.
- `cart.js` aur `seller.js` same naam ke functions dobara bana kar doosre functions overwrite karte the.
- Category keys mismatch ("Crochet" vs "crochet") ki wajah se subcategories/details kabhi match nahi hoti thin.
- Seller ke naye products product page par "not found" aate the (purana `PRODUCTS` constant use hota tha).
- Product page ke custom note / gift note cart mein save nahi hote the.
- Gift Planner: seller products par crash, stock check nahi, double click par duplicate, purane prices.
- Naya seller signup ke baad bina shop ke dashboard khulta tha.

**Security**
- Passwords PBKDF2-SHA256 (100k rounds) + salt se hash. Plain password kahin save nahi hota.
- 5 galat login = 10 minute lock. Admin ka lock alag.
- Har jagah output `esc()` se escape (XSS test pass: product title mein `<img onerror>` daal kar check kiya).
- Links sirf `http/https`, images sirf `images/...` ya `data:image` (`safeUrl`, `safeImg`).
- Login ke baad redirect sirf apni site ke page par (open-redirect block).
- Inline `onclick`/`onerror` hata diye, event listeners use hote hain.
- Seller sirf apni shop ke products/orders badal sakta hai. Order status sirf aage ja sakta hai (Placed→Packed→Shipped→Delivered, ya Cancel).
- Uploaded images canvas se dobara bana kar compress hoti hain (size limit + hidden data saaf).

**Naye features**
- Home page search bar with live suggestions (products, shops, categories) + popular searches.
- Filters: category, subcategory, shop, price, delivery city, rating, in-stock; sort: recommended, best selling, top rated, newest, price.
- Product page: rating summary, "Buy now", wishlist, description ke end par **shop strip + More from this shop**, **Ratings & Reviews**, **You may also like**.
- Reviews sirf woh buyer de sakta hai jis ka order **Delivered** ho (verified purchase). Ek buyer ek review (edit ho sakta hai).
- Wishlist (heart har card par) + wishlist page.
- Best sellers (home section + badge + sort).
- Order history: tabs (All/Active/Delivered/Cancelled), search, cancel (sirf Placed), buy again, review link, timeline.
- Seller registration (Daraz style): Account → Business (shop name unique, NTN for companies) → CNIC (format, 18+, front/back photo) → Bank (IBAN checksum) → admin approval.
- Admin panel: overview, seller verification (auto-checks + CNIC photos, approve/reject/suspend), shops, products (hide/delete), orders (dispute cancel), buyers (block), reviews (hide/delete), settings.

## Version 2 (naya)
**☰ Categories menu** — har page par upar left. Saari categories aur sub-categories, best sellers, new arrivals, account links.
Mobile par yahi poora menu hai. Home page par ab sirf 6 saaf category cards hain.

**Seller plan (platform ki income)**
| Plan | Price | Din |
|---|---|---|
| Monthly | Rs 2,500 | 30 |
| 3 Months | Rs 7,000 | 90 (Rs 500 bachat) |
| Yearly | Rs 25,000 | 365 (2 mahine free) |

Flow: Seller register (free) → Admin CNIC/bank **approve** → seller Studio khol kar products tayyar karta hai (shop abhi buyers ko nahi dikhti)
→ **Plan & Billing** mein plan chun kar hamare account mein payment, phir TID + screenshot upload → Admin **Payments** mein verify
→ shop LIVE → seller ko 🔔 notification + email. Plan khatam hone se 5 din pehle dashboard par reminder, expiry ke baad 3 din mohlat, phir shop hide.
Renew karne par naya period purane period ke khatam hone ke baad se shuru hota hai (seller ke din zaya nahi hote).

**Apne asli account details:** `js/data.js` mein `PLATFORM_PAYMENT_ACCOUNTS` (bank/JazzCash/Easypaisa) aur prices ke liye `SELLER_PLANS` badlein.

**Notifications + email:** 🔔 navbar mein. Seller approve/reject, payment approve/reject, new order, order status (buyer) par notification banti hai.
Phase 1 mein email simulate hoti hai aur **Admin → Email outbox** mein nazar aati hai. Phase 2 mein backend/EmailJS se asli email jayegi.

**Admin naya:** sidebar mein logo, Overview par total orders (poori site) + "Orders by shop" table + income KPI + plans ending soon,
Orders page par shop filter (har shop ke alag orders), Shops mein plan status, **Payments** (proof verify), **Email outbox**.

## Version 3: Animations
`css/motion.css` + `js/motion.js` (har page par `common.js` ke baad). Scroll par cards/sections ka fade-up, hero mein tairte
decorations + "Heart" par chamak, chalti hui trust patti, collage/category cards par 3D tilt, buttons par chamak + ripple,
wishlist dil ka pop, "Add to bag" par item cart ki taraf udta hai, order hone par confetti, back-to-top button.
Jin users ne phone/PC par "Reduce motion" on kiya ho, un ke liye animations khud band ho jati hain.
Koi animation pasand na aaye to `motion.css` mein us ka block hata dein; baaki site par asar nahi parega.

## Testing checklist (team ke liye)
1. Home → search "rose" → results. Filters aur sort try karein.
2. Product kholein → neeche shop, reviews, "You may also like" dikhein.
3. buyer@test.com se login → heart dabayein → Wishlist → Add to cart → Checkout → Order place.
4. My Orders → order cancel karein → stock wapis aana chahiye.
5. Logout → "Become a seller" → poora form bharein (IBAN test: `PK36SCBL0000001123456702`, CNIC photo koi bhi image).
6. Dashboard "under review" dikhaye. `admin/index.html` → login → password change → Seller Applications → Approve documents.
7. Naye seller se login → "not live yet" banner → product add → catalog mein abhi NAHI dikhega.
   Plan & Billing → Monthly → TID `TID123456789` + koi bhi screenshot → submit.
   Admin → Payments → Verify → "Payment received — open shop". Ab product catalog mein dikhega, aur seller ke 🔔 mein "Your shop is now LIVE".
8. seller@test.com se login → Incoming Orders → Packed → Shipped (courier + tracking zaroori) → Delivered.
9. buyer se dobara login → woh product kholein → review likhein.

## Phase 2 (backend) mein zaroor karna
Frontend-only site mein user browser ka data khud badal sakta hai, is liye asal security server par hoti hai:
- Users, passwords (bcrypt/argon2), CNIC, IBAN server DB mein; CNIC images private storage mein, encrypted.
- Login session httpOnly + Secure cookie se, HTTPS lazmi.
- Har API par server-side validation aur role check (buyer/seller/admin).
- Hosting par Content-Security-Policy header lagayein (inline scripts ab nahi hain, is liye `script-src 'self'` chal jayega).
- Demo credentials login page se hata dein.
