/* links.js - Small helpers for shop links and "recently viewed" (owner: Member 2) */

/* Sellers type these links themselves, so only real http(s) addresses are allowed (never "javascript:...") */
export function safeUrl(url) {
  try {
    const u = new URL(String(url || "").trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch {
    return "";
  }
}

/* WhatsApp can be a link or a Pakistani number: 0300-1234567 -> https://wa.me/923001234567 */
function whatsappUrl(value) {
  const digits = String(value || "").replace(/[\s-]/g, "").replace(/^\+?92/, "0");
  return /^03\d{9}$/.test(digits) ? `https://wa.me/92${digits.slice(1)}` : safeUrl(value);
}

/* -> [["Instagram", "https://..."], ...]  only the ones the shop has filled in */
export function shopLinks(social = {}) {
  return [
    ["Instagram", safeUrl(social.instagram)],
    ["Facebook", safeUrl(social.facebook)],
    ["Website", safeUrl(social.website)],
    ["WhatsApp", whatsappUrl(social.whatsapp)]
  ].filter(([, url]) => url);
}

/* ---------- Recently viewed (saved in this browser only) ---------- */
const RECENT_KEY = "wp_recent_v1";

export function getRecentlyViewed() {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(list) ? list.filter((id) => /^[a-f\d]{24}$/i.test(id)) : [];
  } catch {
    return [];
  }
}

export function addRecentlyViewed(productId) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([productId, ...getRecentlyViewed().filter((id) => id !== productId)].slice(0, 12)));
  } catch { /* private window or full storage: not important */ }
}
