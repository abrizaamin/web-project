/* logic.js - Subscription ka hisaab (pure functions - database nahi, is liye test karna asaan).
   Legacy: legacy/js/core.js ka subscriptionInfo + renew rule */
const DAY = 24 * 3600 * 1000;

/**
 * State:  unpaid (kabhi pay nahi kiya) | active | grace (khatam, lekin grace days baqi) | expired
 */
export function subscriptionState(paidUntil, graceDays = 3, now = Date.now()) {
  if (!paidUntil) return { state: "unpaid", paidUntil: null, daysLeft: 0, graceEndsAt: null };
  const end = new Date(paidUntil).getTime();
  const graceEnd = end + graceDays * DAY;
  if (now <= end) return { state: "active", paidUntil: new Date(end), daysLeft: Math.ceil((end - now) / DAY), graceEndsAt: new Date(graceEnd) };
  if (now <= graceEnd) return { state: "grace", paidUntil: new Date(end), daysLeft: 0, graceEndsAt: new Date(graceEnd) };
  return { state: "expired", paidUntil: new Date(end), daysLeft: 0, graceEndsAt: new Date(graceEnd) };
}

/* Renewal: plan wahan se shuru jahan purana khatam ho (agar abhi chal raha hai), warna aaj se */
export function renewalPeriod(currentPaidUntil, days, now = Date.now()) {
  const current = currentPaidUntil ? new Date(currentPaidUntil).getTime() : 0;
  const start = Math.max(now, current);
  return { start: new Date(start), end: new Date(start + days * DAY) };
}

/* Shop live honi chahiye? (active ya grace) */
export function shouldBeLive(paidUntil, graceDays = 3, now = Date.now()) {
  const s = subscriptionState(paidUntil, graceDays, now).state;
  return s === "active" || s === "grace";
}

/* Reminder bhejna hai? (khatam hone mein reminderDays ya kam din, aur isi paidUntil ka pehle nahi bheja) */
export function needsReminder(seller, reminderDays = 3, now = Date.now()) {
  if (!seller || !seller.paidUntil) return false;
  const end = new Date(seller.paidUntil).getTime();
  if (end < now || end - now > reminderDays * DAY) return false;
  return !(seller.lastReminderFor && new Date(seller.lastReminderFor).getTime() === end);
}
