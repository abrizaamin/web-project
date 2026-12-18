/* lockout.js - 5 ghalat password = 10 minute lock (legacy auth.js wala rule) */
export const MAX_FAILED = 5;
export const LOCK_MINUTES = 10;

export function lockMinutesLeft(user, now = Date.now()) {
  if (!user || !user.lockUntil) return 0;
  const ms = new Date(user.lockUntil).getTime() - now;
  return ms > 0 ? Math.ceil(ms / 60000) : 0;
}

/* Ghalat password ke baad naya state */
export function afterFailedLogin(user, now = Date.now()) {
  // Purana lock khatam ho chuka ho to ginti zero se
  const expired = user.lockUntil && new Date(user.lockUntil).getTime() <= now;
  const failed = (expired ? 0 : user.failedLogins || 0) + 1;
  if (failed >= MAX_FAILED) {
    return { failedLogins: 0, lockUntil: new Date(now + LOCK_MINUTES * 60000) };
  }
  return { failedLogins: failed, lockUntil: expired ? null : user.lockUntil || null };
}
