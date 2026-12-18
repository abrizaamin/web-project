/* js/catalog.js — Subcategories, category detail templates, seller info & helpers.
   FIX: pehle keys "Crochet" thin lekin products mein "crochet" hai, is liye kabhi match nahi hota tha.
   Ab sab keys data.js ke CATEGORIES slugs se match karti hain. */
(function (global) {
  const SUBCATEGORIES_BY_CATEGORY = {
    crochet: [
      { id: "flowers", name: "Flowers", emoji: "🌷" },
      { id: "bags", name: "Bags", emoji: "👜" },
      { id: "toys", name: "Toys", emoji: "🧸" },
      { id: "wearables", name: "Wearables", emoji: "🧣" },
      { id: "keychains", name: "Keychains", emoji: "🔑" }
    ],
    candles: [
      { id: "jar-candles", name: "Jar Candles", emoji: "🕯️" },
      { id: "dessert-candles", name: "Dessert & Pillar", emoji: "🧁" }
    ],
    cakes: [
      { id: "birthday", name: "Birthday", emoji: "🎂" },
      { id: "cupcakes", name: "Cupcakes", emoji: "🧁" },
      { id: "custom", name: "Brownies & Custom", emoji: "🎀" }
    ],
    paintings: [
      { id: "mini-canvas", name: "Mini Canvases", emoji: "🎨" },
      { id: "botanical", name: "Botanical & Prints", emoji: "🌿" }
    ],
    "pipe-cleaners": [
      { id: "pipe-bouquets", name: "Flower Bouquets", emoji: "🌸" },
      { id: "pipe-charms", name: "Charms & Miniatures", emoji: "✨" }
    ],
    "gift-baskets": [
      { id: "birthday-baskets", name: "Birthday Hampers", emoji: "🎁" },
      { id: "cozy-baskets", name: "Cozy Care Potlis", emoji: "🧺" },
      { id: "festive-baskets", name: "Eid & Festive", emoji: "🌙" }
    ]
  };

  const COMMON_DETAIL_FIELDS = ["Material", "Size / Dimensions", "Weight", "Care Instructions", "Customization Available", "Gift Wrap & Packaging"];

  // Seller product form inhi fields ko dikhata hai, product page "Details" tab mein show hoti hain
  const CATEGORY_DETAIL_TEMPLATES = {
    crochet: ["Yarn Type", "Washable"],
    candles: ["Wax Type", "Scent Notes", "Burn Time"],
    cakes: ["Flavor", "Serves How Many", "Ingredients", "Allergens", "Shelf Life"],
    paintings: ["Medium", "Surface", "Framed or Not", "Signed"],
    "pipe-cleaners": ["Number of Pieces"],
    "gift-baskets": ["What's Inside", "Occasion"]
  };

  function getSubcategoriesForCategory(category) {
    return SUBCATEGORIES_BY_CATEGORY[slugify(category)] || [];
  }

  function getSubcategoryMeta(category, subId) {
    return getSubcategoriesForCategory(category).find((s) => s.id === subId) || null;
  }

  function getDetailFields(category) {
    return [...COMMON_DETAIL_FIELDS, ...(CATEGORY_DETAIL_TEMPLATES[slugify(category)] || [])];
  }

  function getSellerInfo(shopId) {
    const shop = getShop(shopId) || {};
    return {
      id: shopId,
      businessName: shop.name || "Maker Studio",
      logo: safeImg(shop.logo),
      bio: shop.about || "Handmade in Pakistan.",
      city: shop.city || "Pakistan",
      instagram: safeUrl(shop.instagram),
      website: safeUrl(shop.website),
      whatsapp: Validate.phone(shop.whatsapp) ? `https://wa.me/92${Validate.normalizePhone(shop.whatsapp).slice(1)}` : ""
    };
  }

  function enrichProduct(product) {
    if (!product) return null;
    const sub = getSubcategoryMeta(product.category, product.subcategory);
    const details = Array.isArray(product.details)
      ? product.details.filter((d) => d && d.label && d.value)
      : [];
    if (!details.length) {
      details.push({ label: "Handmade", value: "Yes, made in small batches" });
      if (typeof product.readyInDays === "number") details.push({ label: "Ready in", value: `${product.readyInDays} day(s)` });
      if (product.isBakingItem) details.push({ label: "Delivery", value: "Lahore only (fresh bake)" });
    }
    return {
      ...product,
      subcategoryName: sub ? sub.name : "",
      subcategoryEmoji: sub ? sub.emoji : "✨",
      details,
      seller: getSellerInfo(product.shopId)
    };
  }

  // Shop -> Category -> Subcategory -> Products
  function buildShopCatalogGroups(shopId) {
    const prods = getVisibleProducts().filter((p) => p.shopId === shopId).map(enrichProduct);
    const byCategory = new Map();
    prods.forEach((prod) => {
      const cat = prod.category || "other";
      if (!byCategory.has(cat)) byCategory.set(cat, new Map());
      const subMap = byCategory.get(cat);
      const key = prod.subcategory || "general";
      if (!subMap.has(key)) subMap.set(key, { id: key, name: prod.subcategoryName || "More items", products: [] });
      subMap.get(key).products.push(prod);
    });
    return Array.from(byCategory.entries()).map(([category, subMap]) => ({ category, subcategories: Array.from(subMap.values()) }));
  }

  global.CatalogDemo = {
    SUBCATEGORIES_BY_CATEGORY,
    COMMON_DETAIL_FIELDS,
    CATEGORY_DETAIL_TEMPLATES,
    getSubcategoriesForCategory,
    getSubcategoryMeta,
    getDetailFields,
    getSellerInfo,
    enrichProduct,
    buildShopCatalogGroups
  };
})(window);
