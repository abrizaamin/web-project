/* seed.js - Database mein shuru ka data:  npm run seed
   - 1 admin (pehli login par password badalna lazmi)
   - 1 demo buyer, 1 demo seller (30 din ka plan active)
   - default settings (plans: 2500 / 7000 / 25000)

   Passwords .env se aate hain (SEED_ADMIN_PASSWORD, SEED_DEMO_PASSWORD) - code mein KOI password nahi.
   Dobara chalao to kuch duplicate nahi banta (upsert). Production mein sirf --force ke saath chalta hai. */
import env, { isProd } from "../config/env.js";
import { connectDB, disconnectDB } from "../config/db.js";
import User from "../models/User.js";
import { getSettings } from "../models/Setting.js";
import { password as passwordRule } from "../utils/validators.js";
import { hashPassword } from "../auth/password.js";

function requireStrong(name, value) {
  const r = passwordRule.safeParse(value || "");
  if (!r.success) {
    console.error(`❌ ${name} .env mein set karo (8+ chars, bara + chhota harf, number, symbol). Masla: ${r.error.issues[0].message}`);
    process.exit(1);
  }
  return value;
}

async function upsertUser({ email, name, role, plain, extra = {} }) {
  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`   = ${role.padEnd(6)} ${email} (pehle se hai, chhor diya)`);
    return existing;
  }
  const user = await User.create({ email, name, role, passwordHash: await hashPassword(plain), ...extra });
  console.log(`   + ${role.padEnd(6)} ${email}`);
  return user;
}

async function main() {
  if (isProd && !process.argv.includes("--force")) {
    console.error("❌ Production database par seed sirf `npm run seed -- --force` se chalega.");
    process.exit(1);
  }
  const adminEmail = (env.SEED_ADMIN_EMAIL || "admin@whimsypotli.pk").toLowerCase();
  const adminPass = requireStrong("SEED_ADMIN_PASSWORD", env.SEED_ADMIN_PASSWORD);
  const demoPass = requireStrong("SEED_DEMO_PASSWORD", env.SEED_DEMO_PASSWORD);

  await connectDB();
  console.log("🌱 Seeding...");
  await getSettings();
  console.log("   + settings (plans, grace days)");

  await upsertUser({ email: adminEmail, name: "Site Admin", role: "admin", plain: adminPass, extra: { mustChangePassword: true } });
  await upsertUser({ email: "buyer@demo.whimsypotli.pk", name: "Demo Buyer", role: "buyer", plain: demoPass,
    extra: { phone: "03001234567", addresses: [{ label: "Home", fullName: "Demo Buyer", phone: "03001234567", line1: "House 12, Street 4, Gulberg III", city: "Lahore", province: "Punjab", postalCode: "54660", isDefault: true }] } });
  await upsertUser({ email: "seller@demo.whimsypotli.pk", name: "Demo Seller", role: "seller", plain: demoPass,
    extra: { phone: "03007654321", seller: { cnic: "35202-1234567-1", dateOfBirth: new Date("1998-05-10"), verification: "approved", plan: "monthly", paidUntil: new Date(Date.now() + 30 * 24 * 3600 * 1000) } } });

  console.log("✅ Done. Login emails: admin -> SEED_ADMIN_EMAIL, demo -> buyer@demo.whimsypotli.pk / seller@demo.whimsypotli.pk (password: SEED_DEMO_PASSWORD)");
  await disconnectDB();
}

main().catch(async (e) => {
  console.error("❌ Seed failed:", e.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
