/* upload.js - Image upload middleware + storage (owner: Member 1).

   PUBLIC images (product, shop, avatar)  -> Cloudinary (public URL)
   PRIVATE images (CNIC, payment proof)   -> Cloudinary type "private" (sirf admin ko 5 minute wala signed link)

   Cloudinary .env mein set nahi?  -> local folder server/storage/ (sirf development ke liye).

   Use (dusre members):
     import { imageUpload, saveImage } from "../uploads/upload.js";
     router.post("/", requireAuth, imageUpload.array("images", 4), async (req, res) => {
       const urls = await Promise.all(req.files.map((f) => saveImage(f, { folder: "products" })));
       ...urls.map(u => u.url)
     });
*/
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import env, { hasCloudinary } from "../config/env.js";
import { badRequest } from "../utils/http.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const STORAGE_ROOT = path.resolve(__dirname, "../../storage");
export const PUBLIC_DIR = path.join(STORAGE_ROOT, "public");
const PRIVATE_DIR = path.join(STORAGE_ROOT, "private");

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true
  });
}

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 5, fields: 30, fieldSize: 10 * 1024 },
  fileFilter(req, file, cb) {
    if (!ALLOWED[file.mimetype]) return cb(badRequest("Only JPG, PNG or WEBP images are allowed."));
    cb(null, true);
  }
});

/* Browser ka bataya hua mimetype jhoota ho sakta hai - file ke pehle bytes ("magic bytes") khud check karo */
export function sniffImageType(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.slice(0, 4).toString("ascii") === "RIFF" && buf.slice(8, 12).toString("ascii") === "WEBP") return "webp";
  return null;
}

function uploadToCloudinary(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) => (err ? reject(err) : resolve(result)));
    stream.end(buffer);
  });
}

/**
 * File save karo.
 * @param {Express.Multer.File} file
 * @param {{ folder: string, visibility?: "public"|"private" }} opts
 * @returns public: { url, provider, key }   private: { provider, key, format }  (private ka URL kabhi save nahi)
 */
export async function saveImage(file, { folder, visibility = "public" }) {
  if (!file || !file.buffer) throw badRequest("Image is required.");
  const format = sniffImageType(file.buffer);
  if (!format) throw badRequest("This file is not a valid image.");
  const safeFolder = String(folder || "misc").replace(/[^a-z0-9-]/gi, "").slice(0, 30) || "misc";

  if (hasCloudinary) {
    const result = await uploadToCloudinary(file.buffer, {
      folder: `whimsy-potli/${safeFolder}`,
      type: visibility === "private" ? "private" : "upload",
      resource_type: "image",
      allowed_formats: ["jpg", "png", "webp"],
      transformation: visibility === "public" ? [{ width: 1600, height: 1600, crop: "limit", quality: "auto" }] : undefined
    });
    return visibility === "private"
      ? { provider: "cloudinary", key: result.public_id, format: result.format }
      : { provider: "cloudinary", key: result.public_id, url: result.secure_url };
  }

  // Local (development)
  const name = `${crypto.randomBytes(16).toString("hex")}.${format}`; // random naam - user ka naam kabhi use nahi
  const dir = path.join(visibility === "private" ? PRIVATE_DIR : PUBLIC_DIR, safeFolder);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), file.buffer, { mode: 0o600 });
  const key = `${safeFolder}/${name}`;
  return visibility === "private"
    ? { provider: "local", key, format }
    : { provider: "local", key, url: `/uploads/${key}` };
}

/* PRIVATE file: Cloudinary ka 5 minute wala signed URL, ya local file ka path (admin route stream karega) */
export function privateFileAccess(fileRef) {
  if (!fileRef || !fileRef.key) return null;
  if (fileRef.provider === "cloudinary") {
    const url = cloudinary.utils.private_download_url(fileRef.key, fileRef.format || "jpg", {
      resource_type: "image", type: "private", expires_at: Math.floor(Date.now() / 1000) + 300
    });
    return { url };
  }
  // local: key ko PRIVATE_DIR ke andar hi rehna chahiye (path traversal se bachao)
  const full = path.resolve(PRIVATE_DIR, fileRef.key);
  if (!full.startsWith(PRIVATE_DIR + path.sep)) return null;
  return { filePath: full };
}

/* Admin route ke liye: private file bhejo (redirect ya stream) */
export async function sendPrivateFile(res, fileRef) {
  const access = privateFileAccess(fileRef);
  if (!access) return res.status(404).json({ error: { message: "File not found" } });
  res.set("Cache-Control", "no-store");
  res.set("Content-Security-Policy", "default-src 'none'; img-src 'self'");
  if (access.url) return res.redirect(302, access.url);
  try {
    await fs.access(access.filePath);
  } catch {
    return res.status(404).json({ error: { message: "File not found" } });
  }
  return res.sendFile(access.filePath, { headers: { "X-Content-Type-Options": "nosniff" } });
}

export async function deleteImage(fileRef, visibility = "public") {
  try {
    if (!fileRef || !fileRef.key) return;
    if (fileRef.provider === "cloudinary") {
      await cloudinary.uploader.destroy(fileRef.key, { type: visibility === "private" ? "private" : "upload", resource_type: "image" });
    } else {
      const base = visibility === "private" ? PRIVATE_DIR : PUBLIC_DIR;
      const full = path.resolve(base, fileRef.key);
      if (full.startsWith(base + path.sep)) await fs.unlink(full);
    }
  } catch (e) {
    console.warn("Image delete failed:", e.message);
  }
}
