/* User.js - Buyers, sellers aur admins sab isi collection mein (owner: Member 1).
   passwordHash, lockout aur private CNIC fields kabhi JSON mein bahar nahi jaate. */
import mongoose from "mongoose";

const addressSchema = new mongoose.Schema({
  label: { type: String, trim: true, maxlength: 20, default: "Home" },
  fullName: { type: String, trim: true, maxlength: 60, required: true },
  phone: { type: String, trim: true, match: /^03\d{9}$/, required: true },
  line1: { type: String, trim: true, maxlength: 120, required: true },
  city: { type: String, trim: true, maxlength: 40, required: true },
  province: { type: String, trim: true, maxlength: 40, default: "" },
  postalCode: { type: String, trim: true, maxlength: 5, default: "" },
  isDefault: { type: Boolean, default: false }
}, { _id: true });

const privateFileSchema = new mongoose.Schema({
  provider: { type: String, enum: ["cloudinary", "local"] },
  key: String,        // Cloudinary public_id ya local file ka naam
  format: String
}, { _id: false });

const sellerSchema = new mongoose.Schema({
  cnic: { type: String, match: /^[1-7]\d{4}-\d{7}-\d$/ },
  dateOfBirth: Date,
  cnicFront: privateFileSchema,   // PRIVATE - sirf admin signed link se dekh sakta hai
  cnicBack: privateFileSchema,
  verification: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  verificationNote: { type: String, maxlength: 200 },
  // Subscription (Member 1): shop kab tak live rahegi
  plan: { type: String },
  paidUntil: { type: Date, default: null },
  lastReminderFor: { type: Date, default: null },  // isi paidUntil ka reminder bhej chuke?
  expiredNoticeFor: { type: Date, default: null }  // isi paidUntil ka "expired" notice bhej chuke?
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 100 },
  passwordHash: { type: String, select: false },
  role: { type: String, enum: ["buyer", "seller", "admin"], default: "buyer", index: true },
  status: { type: String, enum: ["active", "blocked"], default: "active" },
  phone: { type: String, trim: true, default: "" },
  avatarUrl: { type: String, default: "" },
  googleId: { type: String, index: true, sparse: true, select: false },
  addresses: {
    type: [addressSchema],
    validate: [(v) => v.length <= 5, "You can save up to 5 addresses"]
  },
  seller: { type: sellerSchema, default: undefined },

  // Security fields (kabhi bahar nahi jaate)
  failedLogins: { type: Number, default: 0, select: false },
  lockUntil: { type: Date, default: null, select: false },
  tokenVersion: { type: Number, default: 0, select: false },
  mustChangePassword: { type: Boolean, default: false },
  lastLoginAt: Date
}, { timestamps: true });

userSchema.index({ role: 1, createdAt: -1 });
userSchema.index({ "seller.paidUntil": 1 });

/* JSON mein sirf safe fields */
userSchema.set("toJSON", {
  versionKey: false,
  transform(doc, ret) {
    delete ret.passwordHash;
    delete ret.failedLogins;
    delete ret.lockUntil;
    delete ret.tokenVersion;
    delete ret.googleId;
    if (ret.seller) {
      // CNIC poora kabhi nahi bhejte; photos ke keys bhi nahi
      ret.seller = {
        cnicMasked: ret.seller.cnic ? `${ret.seller.cnic.slice(0, 5)}-*******-${ret.seller.cnic.slice(-1)}` : "",
        verification: ret.seller.verification,
        verificationNote: ret.seller.verificationNote,
        hasCnicPhotos: Boolean(ret.seller.cnicFront && ret.seller.cnicBack),
        plan: ret.seller.plan,
        paidUntil: ret.seller.paidUntil
      };
    }
    return ret;
  }
});

export default mongoose.models.User || mongoose.model("User", userSchema);
