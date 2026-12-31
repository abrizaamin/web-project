/* env.js - .env file parh kar check karta hai. Koi zaroori value missing ho to server start hi nahi hota
   (behtar hai ke foran error aaye, bajaye is ke ke baad mein ajeeb bugs aayen). */
import "dotenv/config";
import { z } from "zod";
import { PUBLIC_GOOGLE_CLIENT_ID } from "./public.js";

const blankToUndef = (v) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optional = z.preprocess(blankToUndef, z.string().optional());

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().min(1, "MONGO_URI is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  CLOUDINARY_CLOUD_NAME: optional,
  CLOUDINARY_API_KEY: optional,
  CLOUDINARY_API_SECRET: optional,
  SMTP_HOST: optional,
  SMTP_PORT: z.preprocess(blankToUndef, z.coerce.number().int().positive().default(587)),
  SMTP_USER: optional,
  SMTP_PASS: optional,
  MAIL_FROM: z.preprocess(blankToUndef, z.string().default("Whimsy Potli <no-reply@whimsypotli.pk>")),
  GOOGLE_CLIENT_ID: z.preprocess(blankToUndef, z.string().optional().default(PUBLIC_GOOGLE_CLIENT_ID || undefined)),
  GEMINI_API_KEY: optional,
  GEMINI_MODEL: z.preprocess(blankToUndef, z.string().regex(/^[a-z0-9.\-]+$/i).default("gemini-flash-latest")),
  ADMIN_NOTIFY_EMAIL: z.preprocess(blankToUndef, z.string().email().optional()),
  SEED_ADMIN_EMAIL: optional,
  SEED_ADMIN_PASSWORD: optional,
  SEED_DEMO_PASSWORD: optional
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("❌ .env file mein ghalti hai:");
  for (const issue of parsed.error.issues) console.error(`   - ${issue.path.join(".")}: ${issue.message}`);
  process.exit(1);
}

const env = parsed.data;
export const isProd = env.NODE_ENV === "production";
export const allowedOrigins = env.CLIENT_ORIGIN.split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
export const hasCloudinary = Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
export const hasSmtp = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

if (isProd && !hasCloudinary) {
  console.warn("⚠️  Production mein Cloudinary set nahi hai. Render ki disk restart par saaf ho jati hai, images ghaib ho jayengi.");
}

export default env;
