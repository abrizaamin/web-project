/* npm test - chhote unit tests (database ki zaroorat nahi) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { subscriptionState, renewalPeriod, needsReminder } from "../src/subscriptions/logic.js";
import { afterFailedLogin, lockMinutesLeft, MAX_FAILED } from "../src/auth/lockout.js";
import { password, pkPhone, cnic, ibanValid, isAdult, address, email } from "../src/utils/validators.js";

const DAY = 864e5;
const now = Date.UTC(2026, 11, 17, 12);

test("subscription states", () => {
  assert.equal(subscriptionState(null, 3, now).state, "unpaid");
  assert.equal(subscriptionState(new Date(now + 5 * DAY), 3, now).state, "active");
  assert.equal(subscriptionState(new Date(now + 5 * DAY), 3, now).daysLeft, 5);
  assert.equal(subscriptionState(new Date(now - 2 * DAY), 3, now).state, "grace");
  assert.equal(subscriptionState(new Date(now - 4 * DAY), 3, now).state, "expired");
});

test("renewal extends from the later of now / paidUntil", () => {
  const r1 = renewalPeriod(new Date(now + 10 * DAY), 30, now);
  assert.equal(r1.end.getTime(), now + 40 * DAY);
  const r2 = renewalPeriod(new Date(now - 10 * DAY), 30, now);
  assert.equal(r2.start.getTime(), now);
  assert.equal(r2.end.getTime(), now + 30 * DAY);
  assert.equal(renewalPeriod(null, 90, now).end.getTime(), now + 90 * DAY);
});

test("reminder only once per paidUntil", () => {
  const paidUntil = new Date(now + 2 * DAY);
  assert.equal(needsReminder({ paidUntil }, 3, now), true);
  assert.equal(needsReminder({ paidUntil, lastReminderFor: paidUntil }, 3, now), false);
  assert.equal(needsReminder({ paidUntil: new Date(now + 10 * DAY) }, 3, now), false);
  assert.equal(needsReminder({ paidUntil: new Date(now - DAY) }, 3, now), false);
});

test("login lockout after 5 wrong tries", () => {
  let u = { failedLogins: 0, lockUntil: null };
  for (let i = 1; i < MAX_FAILED; i++) { u = afterFailedLogin(u, now); assert.equal(u.failedLogins, i); assert.equal(u.lockUntil, null); }
  u = afterFailedLogin(u, now);
  assert.equal(u.failedLogins, 0);
  assert.equal(lockMinutesLeft(u, now), 10);
  assert.equal(lockMinutesLeft(u, now + 11 * 60000), 0);
  const after = afterFailedLogin(u, now + 11 * 60000); // lock khatam -> ginti 1 se
  assert.equal(after.failedLogins, 1);
  assert.equal(after.lockUntil, null);
});

test("validators", () => {
  assert.equal(password.safeParse("Abcdef1!").success, true);
  assert.equal(password.safeParse("abcdef12").success, false);
  assert.equal(pkPhone.parse("0300-123 4567"), "03001234567");
  assert.equal(pkPhone.parse("+923001234567"), "03001234567");
  assert.equal(pkPhone.safeParse("04001234567").success, false);
  assert.equal(cnic.safeParse("35202-1234567-1").success, true);
  assert.equal(cnic.safeParse("85202-1234567-1").success, false);
  assert.equal(ibanValid("PK36SCBL0000001123456702"), true);
  assert.equal(ibanValid("PK37SCBL0000001123456702"), false);
  assert.equal(isAdult("2000-01-01"), true);
  assert.equal(isAdult(new Date().toISOString().slice(0, 10)), false);
  assert.equal(email.parse("  Ali@Example.COM "), "ali@example.com");
  assert.equal(address.safeParse({ fullName: "Ali Khan", phone: "03001234567", line1: "House 1 Street 2", city: "Lahore", $where: "x" }).success, false);
  const a = address.parse({ fullName: "Ali Khan", phone: "03001234567", line1: "House 1 Street 2", city: "Lahore" });
  assert.equal(a.label, "Home");
});
