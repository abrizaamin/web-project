/* error.js - Har error yahan aata hai aur { error: { message, fields } } ban kar jata hai.
   Production mein andar ki details (stack trace) kabhi user ko nahi bhejte. */
import { ZodError } from "zod";
import mongoose from "mongoose";
import { isProd } from "../config/env.js";

export function notFoundHandler(req, res) {
  res.status(404).json({ error: { message: `Route not found: ${req.method} ${req.originalUrl.split("?")[0]}` } });
}

function zodFields(err) {
  const fields = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "form";
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = err.status || err.statusCode || 500;
  let message = "Something went wrong. Please try again.";
  let fields;

  if (err.expose || (status >= 400 && status < 500 && err.message)) {
    message = err.message;
    fields = err.fields;
  }

  if (err instanceof ZodError) {
    status = 400; message = "Please fix the highlighted fields."; fields = zodFields(err);
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400; message = "Please fix the highlighted fields.";
    fields = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400; message = `Invalid ${err.path}`;
  } else if (err && err.code === 11000) {
    status = 409;
    const key = Object.keys(err.keyPattern || err.keyValue || { value: 1 })[0];
    message = key === "email" ? "This email is already registered." : `This ${key} is already in use.`;
    fields = { [key]: message };
  } else if (err && err.name === "MulterError") {
    status = 400;
    message = err.code === "LIMIT_FILE_SIZE" ? "Image is too large (max 2 MB)." : "Invalid file upload.";
  } else if (err && err.type === "entity.too.large") {
    status = 413; message = "Request is too large.";
  } else if (err && err.type === "entity.parse.failed") {
    status = 400; message = "Invalid JSON body.";
  }

  if (status >= 500) {
    // Server par poori detail log karo, user ko sirf aam message
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
  }

  const body = { error: { message } };
  if (fields) body.error.fields = fields;
  if (!isProd && status >= 500) body.error.debug = String(err && err.message);
  res.status(status).json(body);
}
