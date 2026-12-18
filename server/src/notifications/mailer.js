/* mailer.js - Email bhejna. SMTP set na ho to sirf outbox mein "simulated" save hoti hai.
   PDF: "Postpone real email" - is liye default simulated hai, baad mein .env mein SMTP dal do. */
import nodemailer from "nodemailer";
import env, { hasSmtp } from "../config/env.js";
import Email from "../models/Email.js";

let transporter = null;
if (hasSmtp) {
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS }
  });
}

const oneLine = (s, max) => String(s || "").replace(/[\r\n]+/g, " ").trim().slice(0, max);

/**
 * Email outbox mein daalo (aur SMTP ho to bhejo). Kabhi throw nahi karta.
 * Plain text hi bhejte hain - HTML nahi, taake user ka likha text email mein code na ban sake.
 */
export async function sendEmail({ to, subject, body, userId }) {
  try {
    const doc = await Email.create({
      user: userId || undefined,
      to: oneLine(to, 100),
      subject: oneLine(subject, 150),   // newlines hatao: header injection se bachao
      body: String(body || "").slice(0, 2000),
      status: "simulated"
    });
    if (transporter) {
      try {
        await transporter.sendMail({ from: env.MAIL_FROM, to: doc.to, subject: doc.subject, text: doc.body });
        doc.status = "sent";
      } catch (e) {
        doc.status = "failed";
        doc.error = oneLine(e.message, 300);
      }
      await doc.save();
    }
    return doc;
  } catch (e) {
    console.error("sendEmail failed:", e.message);
    return null;
  }
}
