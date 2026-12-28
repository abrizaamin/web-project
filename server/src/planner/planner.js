/* planner.js - Gift planner rules: scores every product against the buyer's answers (Phase 2, no real AI yet).
   Legacy: old/js/planner.js.  In Phase 3 an AI model can replace rankGifts(); the routes and the page stay the same. */

export const MAX_ITEMS = 4;

export const OCCASIONS = {
  Birthday: ["birthday", "party", "cake", "cupcake", "gift"],
  Anniversary: ["anniversary", "romantic", "rose", "candle"],
  Eid: ["eid", "festive", "sweet", "dates", "chocolate"],
  Wedding: ["romantic", "decor", "flower", "painting", "bouquet"],
  "Thank you": ["sweet", "brownie", "mini", "chocolate", "card"]
};
export const RECIPIENTS = {
  Mother: ["cozy", "flower", "tea", "scent", "bouquet"],
  Friend: ["cute", "keychain", "mini", "chocolate"],
  Sister: ["cute", "pink", "bunny", "tote", "scrunchie"],
  "Husband / Wife": ["romantic", "anniversary", "rose", "chocolate"],
  Colleague: ["pen", "mini", "tote", "print", "cookie"]
};

const IGNORE = new Set(["she", "her", "his", "him", "the", "and", "for", "with", "who", "that", "this", "they", "them", "are", "was", "has",
  "like", "love", "want", "some", "something", "thing", "little", "very", "really", "also", "gift", "need", "please"]);

/* "She loves pink, vanilla candles" -> ["pink", "vanilla", "candle"]  (last "s" removed so candles = candle) */
export function ideaWords(text) {
  const words = String(text || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w));
  return [...new Set(words.filter((w) => w.length > 2 && !IGNORE.has(w)))].slice(0, 30);
}

/* Points: the buyer's own words count most, then the occasion, then the person. A good rating helps a little. */
export function giftScore(product, { ideas, occasion, recipient }) {
  const title = String(product.title || "").toLowerCase();
  const options = (product.variations || []).flatMap((v) => v.options || []).join(" ");
  const other = `${product.description || ""} ${product.category} ${product.subCategory || ""} ${options}`.toLowerCase();
  const points = (words, inTitle, elsewhere) => words.reduce((sum, w) => sum + (title.includes(w) ? inTitle : other.includes(w) ? elsewhere : 0), 0);
  return points(ideas, 4, 3) + points(OCCASIONS[occasion] || [], 2, 1.5) + points(RECIPIENTS[recipient] || [], 1.5, 1) + (product.ratingAvg || 0) * 0.2;
}

/* Best match first. Products must already be sorted by sold count, so equal scores show the more popular one first. */
export function rankGifts(products, answers) {
  const context = { ...answers, ideas: ideaWords(answers.ideas) };
  return products.map((product) => ({ product, score: giftScore(product, context) })).sort((a, b) => b.score - a.score).map((x) => x.product);
}

/* Fill the basket within the budget: first one from each category (variety), then anything that still fits */
export function fillBasket(ranked, budget) {
  const items = [];
  let total = 0;
  const add = (p) => { items.push(p); total += p.price; };
  for (const p of ranked) {
    if (items.length < MAX_ITEMS && total + p.price <= budget && !items.some((i) => i.category === p.category)) add(p);
  }
  for (const p of ranked) {
    if (items.length < MAX_ITEMS && total + p.price <= budget && !items.includes(p)) add(p);
  }
  return items;
}
