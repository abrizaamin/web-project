/* planner.routes.js - /api/planner  Suggests a gift basket from the live catalog (guests can use it too) */
import { Router } from "express";
import { z } from "zod";
import Product from "../models/Product.js";
import { validate } from "../middleware/validate.js";
import { objectId } from "../utils/validators.js";
import { ok, conflict } from "../utils/http.js";
import { CARD_FIELDS, CARD_SHOP } from "../catalog/cards.js";
import { SORTS, buildProductFilter } from "../catalog/product-search.js";
import { MAX_ITEMS, OCCASIONS, RECIPIENTS, fillBasket, rankGifts } from "./planner.js";
import { aiPickGifts } from "./ai.js";
import rateLimit from "express-rate-limit";

const router = Router();

/* AI calls cost quota: 20 baskets per 10 minutes per IP is plenty for a real buyer */
const plannerLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false,
  message: { error: { message: "Too many gift plans. Please wait a few minutes and try again." } }
});
const BUDGET_MESSAGE = "Please enter a budget between Rs 300 and Rs 500,000.";

const answers = {
  budget: z.number({ invalid_type_error: BUDGET_MESSAGE, required_error: BUDGET_MESSAGE }).int(BUDGET_MESSAGE).min(300, BUDGET_MESSAGE).max(500000, BUDGET_MESSAGE),
  city: z.enum(["Lahore", "Karachi", "Islamabad", "Faisalabad", "Multan"]),
  occasion: z.enum(Object.keys(OCCASIONS)),
  recipient: z.enum(Object.keys(RECIPIENTS)),
  ideas: z.string().trim().max(300).optional().default("")
};
const planBody = z.object(answers).strict();
const swapBody = z.object({
  ...answers,
  keep: z.array(objectId).max(MAX_ITEMS - 1), // the other items in the basket
  seen: z.array(objectId).max(200)            // everything suggested so far, including the item being replaced
}).strict();

/* In stock, within the budget, and delivered to the city. Same rules as the products page. */
async function giftOptions({ city, budget }) {
  const { filter } = await buildProductFilter({ q: "", city, max: budget, stock: "1" });
  return Product.find(filter).sort(SORTS["best-selling"]).limit(300).select(`${CARD_FIELDS} description`).populate(CARD_SHOP).lean();
}

/* POST /api/planner  { budget, city, occasion, recipient, ideas }
   -> { items, note, ai }  items: up to 4 (empty when nothing fits). With AI each item also has aiReason. */
router.post("/", plannerLimiter, validate({ body: planBody }), async (req, res) => {
  const ranked = rankGifts(await giftOptions(req.body), req.body);
  const ai = await aiPickGifts(ranked, req.body, MAX_ITEMS);   // null when AI is off or fails
  if (ai) return ok(res, { items: ai.items, note: ai.note, ai: true });
  ok(res, { items: fillBasket(ranked, req.body.budget), note: "", ai: false });
});

/* POST /api/planner/swap  { ...answers, keep, seen }  -> { item }  one other item that fits the money left */
router.post("/swap", validate({ body: swapBody }), async (req, res) => {
  const { keep, seen, budget } = req.body;
  const kept = await Product.find({ _id: { $in: keep } }).select("price").lean();
  const moneyLeft = budget - kept.reduce((sum, p) => sum + p.price, 0);
  const options = rankGifts(await giftOptions(req.body), req.body)
    .filter((p) => p.price <= moneyLeft && !keep.includes(String(p._id)) && !seen.includes(String(p._id)));
  if (!options.length) throw conflict("No other item fits your budget for this spot.");
  ok(res, { item: options[0] });
});

export default router;
