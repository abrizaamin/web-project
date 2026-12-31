/* db.js - MongoDB se connection */
import mongoose from "mongoose";
import env from "./env.js";
import dns from "node:dns";
dns.setServers(["1.1.1.1", "8.8.8.8"]);

// NoSQL injection se bachao: (1) Express 5 ka query parser "?a[$ne]=x" ko object nahi banata,
// (2) security.js ka sanitizeInput body se "$" keys hata deta hai, (3) har route Zod se type check karta hai.
// Schema mein jo field nahi, us par query na chale

mongoose.set("strictQuery", true);

export async function connectDB() {
  mongoose.connection.on("disconnected", () => console.warn("⚠️  MongoDB disconnected"));
  mongoose.connection.on("reconnected", () => console.log("✅ MongoDB reconnected"));
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log(`✅ MongoDB connected: ${mongoose.connection.name}`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
