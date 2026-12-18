/* password.js - bcrypt helpers (ek jagah, taake rounds har jagah same hon) */
import bcrypt from "bcryptjs";

export const BCRYPT_ROUNDS = 12;

export function hashPassword(plain) {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export function checkPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

// User na mile tab bhi bcrypt chalao taake response time se pata na chale ke email registered hai ya nahi
let dummy = null;
export function dummyHash() {
  if (!dummy) dummy = bcrypt.hashSync("dummy-password-for-timing", BCRYPT_ROUNDS);
  return dummy;
}
