/* http.js - Sab members yahi helpers use karein taake har response ek jaisa ho.
   Success: { data }     Error: { error: { message, fields } }   (PDF ka rule) */

export class AppError extends Error {
  /**
   * @param {number} status  HTTP status (400, 401, 403, 404, 409...)
   * @param {string} message User ko dikhne wala saaf message
   * @param {object} [fields] Form field errors, e.g. { email: "Already registered" }
   */
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
    this.expose = true; // ye message user ko dikhana safe hai
  }
}

export const badRequest = (msg = "Invalid request", fields) => new AppError(400, msg, fields);
export const unauthorized = (msg = "Please log in first") => new AppError(401, msg);
export const forbidden = (msg = "You are not allowed to do this") => new AppError(403, msg);
export const notFound = (msg = "Not found") => new AppError(404, msg);
export const conflict = (msg, fields) => new AppError(409, msg, fields);

export function ok(res, data, status = 200) {
  return res.status(status).json({ data });
}

/* ?page=2&limit=20 ko safe numbers mein badlo */
export function pageParams(query, maxLimit = 50) {
  const page = Math.max(1, Math.min(1000, parseInt(query.page, 10) || 1));
  const limit = Math.max(1, Math.min(maxLimit, parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

/* Search box ka text regex mein jaane se pehle escape (ReDoS / injection se bachao) */
export function escapeRegex(text) {
  return String(text || "").slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
