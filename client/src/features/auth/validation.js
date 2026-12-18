/* validation.js - Form check browser mein (sirf jaldi feedback ke liye; asli check server par Zod se hota hai) */
export const rules = {
  name: (v) => (/^[A-Za-z][A-Za-z .'-]{1,59}$/.test(v.trim()) ? "" : "Enter your name (letters only, 2+ characters)."),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) && v.length <= 100 ? "" : "Enter a valid email address."),
  phone: (v) => (!v || /^03\d{9}$/.test(v.replace(/[\s-]/g, "")) ? "" : "Use format 03XXXXXXXXX."),
  password: (v) => {
    if (v.length < 8) return "At least 8 characters.";
    if (v.length > 64) return "Too long (max 64).";
    if (!/[a-z]/.test(v)) return "Add a lowercase letter.";
    if (!/[A-Z]/.test(v)) return "Add an uppercase letter.";
    if (!/\d/.test(v)) return "Add a number.";
    if (!/[^A-Za-z0-9]/.test(v)) return "Add a symbol (e.g. @ # !).";
    return "";
  }
};

export function passwordStrength(v) {
  let score = 0;
  if (v.length >= 8) score++;
  if (v.length >= 12) score++;
  if (/[a-z]/.test(v) && /[A-Z]/.test(v)) score++;
  if (/\d/.test(v)) score++;
  if (/[^A-Za-z0-9]/.test(v)) score++;
  return ["Too weak", "Weak", "Okay", "Good", "Strong", "Very strong"][score];
}
