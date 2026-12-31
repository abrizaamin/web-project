/* api/index.js - Vercel par backend yahan se chalta hai (serverless function).
   Local par is file ki zaroorat nahi: wahan `npm run dev` src/server.js chalata hai.
   Har request se pehle MongoDB connection pakka karta hai (ek dafa banta hai, phir dobara use hota hai). */
import mongoose from "mongoose";
import app from "../src/app.js";
import { connectDB } from "../src/config/db.js";

let connecting = null;

async function ensureDB() {
  if (mongoose.connection.readyState === 1) return;
  if (!connecting) {
    connecting = connectDB().catch((err) => {
      connecting = null; // agli request dobara koshish kare
      throw err;
    });
  }
  await connecting;
}

export default async function handler(req, res) {
  try {
    await ensureDB();
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ error: { message: "Database is not reachable right now. Please try again in a minute." } }));
  }
  return app(req, res);
}
