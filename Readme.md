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

## Testing checklist (team ke liye)
1. Home → search "rose" → results. Filters aur sort try karein.
2. Product kholein → neeche shop, reviews, "You may also like" dikhein.
3. buyer@test.com se login → heart dabayein → Wishlist → Add to cart → Checkout → Order place.
4. My Orders → order cancel karein → stock wapis aana chahiye.
5. Logout → "Become a seller" → poora form bharein (IBAN test: `PK36SCBL0000001123456702`, CNIC photo koi bhi image).
6. Dashboard "under review" dikhaye. `admin/index.html` → login → password change → Seller Applications → Approve.
7. Naye seller se login → product add (photo upload) → catalog mein search karein.
8. seller@test.com se login → Incoming Orders → Packed → Shipped (courier + tracking zaroori) → Delivered.
9. buyer se dobara login → woh product kholein → review likhein.

## Phase 2 (backend) mein zaroor karna
Frontend-only site mein user browser ka data khud badal sakta hai, is liye asal security server par hoti hai:
- Users, passwords (bcrypt/argon2), CNIC, IBAN server DB mein; CNIC images private storage mein, encrypted.
- Login session httpOnly + Secure cookie se, HTTPS lazmi.
- Har API par server-side validation aur role check (buyer/seller/admin).
- Hosting par Content-Security-Policy header lagayein (inline scripts ab nahi hain, is liye `script-src 'self'` chal jayega).
- Demo credentials login page se hata dein.
