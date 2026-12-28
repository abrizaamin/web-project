/* seed-catalog.js - Starting categories for the catalog:  npm run seed:catalog   (owner: Member 2)
   Safe to run again: a category that already exists is skipped, so admin edits are never lost.
   Demo shops and products will be added here in the next step. */
import { isProd } from "../config/env.js";
import { connectDB, disconnectDB } from "../config/db.js";
import Category from "../models/Category.js";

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

async function main() {
  if (isProd && !process.argv.includes("--force")) {
    console.error("❌ On the production database this only runs with:  npm run seed:catalog -- --force");
    process.exit(1);
  }
  await connectDB();
  console.log("🌱 Seeding categories...");
  await seedCategories();
  console.log("✅ Done.");
  await disconnectDB();
}

main().catch(async (e) => {
  console.error("❌ Catalog seed failed:", e.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
