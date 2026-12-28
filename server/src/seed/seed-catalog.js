/* seed-catalog.js - Categories + demo shops, products and reviews:  npm run seed:catalog   (owner: Member 2)
   Run "npm run seed" first (accounts). Safe to run again: anything that already exists is skipped.
   Demo makers log in with SEED_DEMO_PASSWORD from .env. Legacy data: old/js/data.js */
import env, { isProd } from "../config/env.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { hashPassword } from "../auth/password.js";
import { password as passwordRule } from "../utils/validators.js";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import Review from "../models/Review.js";
import Shop from "../models/Shop.js";
import User from "../models/User.js";
import { refreshProductRating } from "../reviews/review.service.js";

const COMMON_FIELDS = ["Material", "Size / Dimensions", "Weight", "Care Instructions", "Customization Available", "Gift Wrap & Packaging"];
const sub = (slug, name, emoji) => ({ slug, name, emoji });

const CATEGORIES = [
  { slug: "crochet", name: "Crochet", emoji: "🧶", image: "/images/Crochet.jpeg",
    subCategories: [sub("flowers", "Flowers", "🌷"), sub("bags", "Bags", "👜"), sub("toys", "Toys", "🧸"), sub("wearables", "Wearables", "🧣"), sub("keychains", "Keychains", "🔑")],
    detailFields: ["Yarn Type", "Washable"] },
  { slug: "candles", name: "Scented Candles", emoji: "🕯️", image: "/images/Candles.jpg",
    subCategories: [sub("jar-candles", "Jar Candles", "🕯️"), sub("dessert-candles", "Dessert & Pillar", "🧁")],
    detailFields: ["Wax Type", "Scent Notes", "Burn Time"] },
  { slug: "cakes", name: "Cakes", emoji: "🎂", image: "/images/cake.jpg",
    subCategories: [sub("birthday", "Birthday", "🎂"), sub("cupcakes", "Cupcakes", "🧁"), sub("custom", "Brownies & Custom", "🎀")],
    detailFields: ["Flavor", "Serves How Many", "Ingredients", "Allergens", "Shelf Life"] },
  { slug: "paintings", name: "Paintings", emoji: "🎨", image: "/images/paintings.jpg",
    subCategories: [sub("mini-canvas", "Mini Canvases", "🎨"), sub("botanical", "Botanical & Prints", "🌿")],
    detailFields: ["Medium", "Surface", "Framed or Not", "Signed"] },
  { slug: "pipe-cleaners", name: "Pipe Cleaners", emoji: "🌸", image: "/images/pipe-cleaners.jpg",
    subCategories: [sub("pipe-bouquets", "Flower Bouquets", "🌸"), sub("pipe-charms", "Charms & Miniatures", "✨")],
    detailFields: ["Number of Pieces"] },
  { slug: "gift-baskets", name: "Gift Baskets", emoji: "🧺", image: "/images/gift-baskets.jpg",
    subCategories: [sub("birthday-baskets", "Birthday Hampers", "🎁"), sub("cozy-baskets", "Cozy Care Potlis", "🧺"), sub("festive-baskets", "Eid & Festive", "🌙")],
    detailFields: ["What's Inside", "Occasion"] }
];

const YEAR = 365 * 24 * 3600 * 1000;
const cities = (fees) => Object.entries(fees).map(([city, fee]) => ({ city, fee }));

/* Product photos: no real ones yet, so each demo product uses its category photo */
const SHOPS = [
  { email: "seller@demo.whimsypotli.pk", ownerName: "Demo Seller", name: "Crochet Corner", city: "Lahore",
    description: "Handmade crochet flowers, keychains and bags.", deliveryCities: cities({ Lahore: 150, Karachi: 300, Islamabad: 250, Multan: 280 }),
    products: [
      { title: "Crochet Sunflower Bouquet", category: "crochet", subCategory: "flowers", price: 1200, stock: 8, soldCount: 42, readyInDays: 3, description: "Handmade sunflowers that never wilt. A cute gift or home decor.", color: ["Yellow", "Pink"], size: ["Small", "Large"] },
      { title: "Crochet Tote Bag", category: "crochet", subCategory: "bags", price: 2200, stock: 5, soldCount: 18, readyInDays: 5, description: "Soft cotton tote, strong and stylish.", color: ["Cream", "Pink", "Green"] },
      { title: "Crochet Bear Keychain", category: "crochet", subCategory: "keychains", price: 450, stock: 20, soldCount: 95, readyInDays: 2, description: "Tiny teddy bear keychain with a cute face.", color: ["Brown", "Pink"] }
    ] },
  { email: "sweet-oven@demo.whimsypotli.pk", ownerName: "Sweet Oven Maker", name: "Sweet Oven", city: "Lahore",
    description: "Custom cakes, cupcakes and brownies baked fresh.", deliveryCities: cities({ Lahore: 200 }),
    products: [
      { title: "Chocolate Truffle Cake", category: "cakes", subCategory: "birthday", price: 2500, stock: 5, soldCount: 67, readyInDays: 1, isBakingItem: true, description: "Rich chocolate cake with ganache. Perfect for a birthday party.", size: ["1 lb", "2 lb"] },
      { title: "Vanilla Cupcakes (box of 6)", category: "cakes", subCategory: "cupcakes", price: 1400, stock: 12, soldCount: 51, readyInDays: 1, isBakingItem: true, description: "Fluffy vanilla cupcakes with pink frosting.", size: ["Box of 6", "Box of 12"] },
      { title: "Walnut Brownie Box", category: "cakes", subCategory: "custom", price: 1100, stock: 10, soldCount: 33, readyInDays: 1, isBakingItem: true, description: "Fudgy chocolate brownies with crunchy walnuts.", size: ["Box of 6"] }
    ] },
  { email: "glow-wick@demo.whimsypotli.pk", ownerName: "Glow Wick Maker", name: "Glow & Wick", city: "Lahore",
    description: "Scented soy candles poured in small batches.", deliveryCities: cities({ Lahore: 150, Karachi: 280, Islamabad: 250, Faisalabad: 220 }),
    products: [
      { title: "Vanilla Bloom Soy Candle", category: "candles", subCategory: "jar-candles", price: 950, stock: 15, soldCount: 74, readyInDays: 2, description: "Warm vanilla scent, 40 hour burn time.", color: ["White", "Pink"], size: ["Small", "Large"] },
      { title: "Rose Petal Candle Jar", category: "candles", subCategory: "jar-candles", price: 1300, stock: 9, soldCount: 29, readyInDays: 3, description: "Rose scented candle with dried petals. A romantic anniversary gift.", color: ["Pink"], size: ["Medium"] },
      { title: "Matcha Mint Mini Candle", category: "candles", subCategory: "jar-candles", price: 600, stock: 18, soldCount: 40, readyInDays: 2, description: "Fresh matcha and mint, travel size.", color: ["Green"], size: ["Mini"] }
    ] },
  { email: "rang-studio@demo.whimsypotli.pk", ownerName: "Rang Studio Maker", name: "Rang Studio", city: "Islamabad",
    description: "Original paintings and mini canvases.", deliveryCities: cities({ Islamabad: 150, Lahore: 250, Karachi: 350 }),
    products: [
      { title: "Sunset Mini Canvas Painting", category: "paintings", subCategory: "mini-canvas", price: 3000, stock: 4, soldCount: 9, readyInDays: 7, description: "Hand painted acrylic sunset, 8x10 inch.", size: ["8x10", "12x16"] },
      { title: "Floral Watercolor Print", category: "paintings", subCategory: "botanical", price: 1800, stock: 7, soldCount: 14, readyInDays: 4, description: "Soft watercolor flowers on thick paper.", size: ["A5", "A4"] }
    ] },
  { email: "fuzzy-friends@demo.whimsypotli.pk", ownerName: "Fuzzy Friends Maker", name: "Fuzzy Friends", city: "Karachi",
    description: "Pipe cleaner flowers, bouquets and cute figures.", deliveryCities: cities({ Karachi: 150, Lahore: 280, Islamabad: 300 }),
    products: [
      { title: "Pipe Cleaner Rose Bouquet", category: "pipe-cleaners", subCategory: "pipe-bouquets", price: 1500, stock: 10, soldCount: 58, readyInDays: 3, description: "Bouquet of 6 pipe cleaner roses. A romantic anniversary gift.", color: ["Red", "Pink", "Mixed"] },
      { title: "Pipe Cleaner Daisy Pen", category: "pipe-cleaners", subCategory: "pipe-charms", price: 350, stock: 25, soldCount: 80, readyInDays: 2, description: "Pen with a fluffy daisy on top.", color: ["White", "Yellow"] },
      { title: "Pipe Cleaner Bunny", category: "pipe-cleaners", subCategory: "pipe-charms", price: 500, stock: 14, soldCount: 37, readyInDays: 2, description: "Soft little bunny figure.", color: ["White", "Pink"] }
    ] },
  { email: "potli-baskets@demo.whimsypotli.pk", ownerName: "Potli Baskets Maker", name: "Potli Baskets", city: "Lahore",
    description: "Ready-made gift baskets for every occasion.", deliveryCities: cities({ Lahore: 180, Karachi: 320, Islamabad: 260, Faisalabad: 240, Multan: 260 }),
    products: [
      { title: "Cozy Night Gift Basket", category: "gift-baskets", subCategory: "cozy-baskets", price: 3500, stock: 6, soldCount: 25, readyInDays: 3, description: "Candle, tea, chocolates and a soft scrunchie." },
      { title: "Eid Mubarak Treat Basket", category: "gift-baskets", subCategory: "festive-baskets", price: 2800, stock: 8, soldCount: 31, readyInDays: 2, description: "Dates, sweets and a handmade card." }
    ] }
];

/* Demo reviews. The reviewers are demo buyers without a password, so nobody can log in as them */
const REVIEWS = [
  { name: "Ayesha Khan", product: "Crochet Sunflower Bouquet", rating: 5, date: "2026-03-02", text: "Bilkul real sunflowers jaise lagte hain. Packing bhi bohat pyari thi!" },
  { name: "Hira Shah", product: "Crochet Sunflower Bouquet", rating: 4, date: "2026-04-11", text: "Beautiful bouquet, delivery thori late thi lekin quality zabardast." },
  { name: "Usman Ali", product: "Chocolate Truffle Cake", rating: 5, date: "2026-05-20", text: "Rich and moist. Birthday par sab ne pasand kiya." },
  { name: "Maham Raza", product: "Vanilla Bloom Soy Candle", rating: 5, date: "2026-02-14", text: "Vanilla scent itni soft hai, poora kamra mehak jata hai." },
  { name: "Zara Tariq", product: "Crochet Bear Keychain", rating: 4, date: "2026-06-01", text: "Cute keychain, size thora chota hai lekin adorable." },
  { name: "Bilal Hassan", product: "Pipe Cleaner Rose Bouquet", rating: 5, date: "2026-06-18", text: "Anniversary gift ke liye perfect tha." },
  { name: "Sana Malik", product: "Cozy Night Gift Basket", rating: 4, date: "2026-07-09", text: "Ammi ko bohat pasand aaya, chocolates fresh thin." }
];

async function seedCategories() {
  for (const [i, c] of CATEGORIES.entries()) {
    if (await Category.exists({ slug: c.slug })) {
      console.log(`   = ${c.slug} (already there, skipped)`);
      continue;
    }
    await Category.create({ ...c, sortOrder: (i + 1) * 10, detailFields: [...COMMON_FIELDS, ...c.detailFields] });
    console.log(`   + ${c.slug} (${c.subCategories.length} sub categories)`);
  }
}

/* The shop owner's account. Plan is paid for a year, otherwise the subscription job would hide the demo shop */
async function demoOwner({ email, ownerName }) {
  const paidUntil = new Date(Date.now() + YEAR);
  const existing = await User.findOne({ email });
  if (existing) {
    await User.updateOne({ _id: existing._id }, { $max: { "seller.paidUntil": paidUntil } });
    return existing;
  }
  return User.create({ email, name: ownerName, role: "seller", passwordHash: await hashPassword(env.SEED_DEMO_PASSWORD),
    seller: { verification: "approved", plan: "yearly", paidUntil } });
}

async function seedShops() {
  const imageOf = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.image]));
  for (const { email, ownerName, products, ...shopData } of SHOPS) {
    // Checks every shop AND product, so if the internet drops halfway you can simply run it again
    let shop = await Shop.findOne({ name: shopData.name });
    if (!shop) {
      const owner = await demoOwner({ email, ownerName });
      if (await Shop.exists({ owner: owner._id })) {
        console.log(`   = ${shopData.name} (skipped: ${email} already has another shop)`);
        continue;
      }
      shop = await Shop.create({ ...shopData, owner: owner._id, status: "active", approvedAt: new Date() });
    }
    // Demo hero picture for the shop page (only when the shop has none)
    if (!shop.banner) await Shop.updateOne({ _id: shop._id }, { $set: { banner: imageOf[products[0].category] } });
    let added = 0;
    for (const { color, size, ...p } of products) {
      if (await Product.exists({ shop: shop._id, title: p.title })) continue;
      const variations = [];
      if (color) variations.push({ name: "Color", options: color });
      if (size) variations.push({ name: "Size", options: size });
      await Product.create({ ...p, variations, images: [imageOf[p.category]], shop: shop._id, owner: shop.owner, status: "approved" });
      added += 1;
    }
    console.log(added ? `   + ${shopData.name} (${added} products)` : `   = ${shopData.name} (already there, skipped)`);
  }
}

async function seedReviews() {
  let added = 0;
  for (const r of REVIEWS) {
    const product = await Product.findOne({ title: r.product }).select("_id");
    if (!product) continue;
    const email = `${r.name.toLowerCase().replace(/\s+/g, "-")}@demo.whimsypotli.pk`;
    const user = await User.findOne({ email }) || await User.create({ email, name: r.name, role: "buyer" });
    if (!(await Review.exists({ product: product._id, user: user._id }))) {
      await Review.create({ product: product._id, user: user._id, rating: r.rating, text: r.text, createdAt: new Date(r.date) });
      added += 1;
    }
    await refreshProductRating(product._id);
  }
  console.log(added ? `   + ${added} reviews` : "   = reviews (already there, skipped)");
}

async function main() {
  if (isProd && !process.argv.includes("--force")) {
    console.error("❌ On the production database this only runs with:  npm run seed:catalog -- --force");
    process.exit(1);
  }
  if (!passwordRule.safeParse(env.SEED_DEMO_PASSWORD || "").success) {
    console.error("❌ Set SEED_DEMO_PASSWORD in .env first (8+ characters, upper + lower case, number, symbol).");
    process.exit(1);
  }
  await connectDB();
  console.log("🌱 Seeding categories...");
  await seedCategories();
  console.log("🌱 Seeding demo shops and products...");
  await seedShops();
  console.log("🌱 Seeding demo reviews...");
  await seedReviews();
  console.log("✅ Done.");
  await disconnectDB();
}

main().catch(async (e) => {
  console.error("❌ Catalog seed failed:", e.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
