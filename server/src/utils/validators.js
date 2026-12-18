/* validators.js - Shared Zod rules (legacy/js/core.js ke Validate helpers ka server version).
   Dusre members bhi yahan se import kar sakte hain: import { objectId, pkPhone } from "../utils/validators.js" */
import { z } from "zod";

const trimmed = (max) => z.string().trim().max(max);

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const email = z.string().trim().toLowerCase().max(100).email("Enter a valid email address");

export const personName = trimmed(60)
  .min(2, "Name must be at least 2 characters")
  .regex(/^[A-Za-z][A-Za-z .'-]*$/, "Use letters only");

export const password = z.string()
  .min(8, "Password must be at least 8 characters")
  .max(64, "Password is too long")
  .regex(/[a-z]/, "Add a lowercase letter")
  .regex(/[A-Z]/, "Add an uppercase letter")
  .regex(/\d/, "Add a number")
  .regex(/[^A-Za-z0-9]/, "Add a symbol (e.g. @ # !)");

/* Pakistani mobile: 03XXXXXXXXX (spaces/dashes hata kar) */
export const pkPhone = z.string().trim()
  .transform((s) => s.replace(/[\s-]/g, "").replace(/^\+92/, "0"))
  .pipe(z.string().regex(/^03\d{9}$/, "Use format 03XXXXXXXXX"));

/* CNIC: 12345-1234567-1, pehla digit 1-7 */
export const cnic = z.string().trim()
  .regex(/^[1-7]\d{4}-\d{7}-\d$/, "Use format 12345-1234567-1");

export function isAdult(dateStr, minAge = 18) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age >= minAge && age <= 120;
}

export const dateOfBirth = z.string().trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use date format YYYY-MM-DD")
  .refine((s) => isAdult(s), "You must be at least 18 years old");

/* IBAN: PK + 2 digits + 4 letters bank code + 16 digits, mod-97 check */
export function ibanValid(raw) {
  const iban = String(raw || "").replace(/\s+/g, "").toUpperCase();
  if (!/^PK\d{2}[A-Z]{4}\d{16}$/.test(iban)) return false;
  const moved = iban.slice(4) + iban.slice(0, 4);
  const digits = moved.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (const ch of digits) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}
export const iban = z.string().transform((s) => s.replace(/\s+/g, "").toUpperCase())
  .refine(ibanValid, "Enter a valid Pakistani IBAN (PK...)");

export const address = z.object({
  label: trimmed(20).min(1).default("Home"),
  fullName: personName,
  phone: pkPhone,
  line1: trimmed(120).min(5, "Address is too short"),
  city: trimmed(40).min(2, "Enter a city"),
  province: trimmed(40).optional().default(""),
  postalCode: z.string().trim().regex(/^(\d{5})?$/, "Postal code is 5 digits").optional().default(""),
  isDefault: z.boolean().optional().default(false)
}).strict();

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional()
}).passthrough();
