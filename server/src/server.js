/* server.js - Yahan se server start hota hai:  npm run dev  (ya production mein npm start) */
import env from "./config/env.js";
import { connectDB, disconnectDB } from "./config/db.js";
import app from "./app.js";
import { runSubscriptionJob } from "./subscriptions/subscription.service.js";

const HOUR = 60 * 60 * 1000;

async function start() {
  await connectDB();

  const server = app.listen(env.PORT, () => {
    console.log(`🚀 API running on http://localhost:${env.PORT}  (health: /api/health)`);
  });

  // Subscription reminders + expiry: start par ek dafa, phir har ghante
  const job = async () => {
    try {
      const r = await runSubscriptionJob();
      if (r.reminded || r.expired) console.log(`⏰ Subscription job: ${r.reminded} reminders, ${r.expired} expired`);
    } catch (e) {
      console.error("Subscription job failed:", e.message);
    }
  };
  setTimeout(job, 10 * 1000);
  const timer = setInterval(job, HOUR);

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down...`);
    clearInterval(timer);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

process.on("unhandledRejection", (err) => console.error("Unhandled promise rejection:", err));

start().catch((err) => {
  console.error("❌ Server start failed:", err.message);
  process.exit(1);
});
