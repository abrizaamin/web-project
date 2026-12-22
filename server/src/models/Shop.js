import mongoose from "mongoose";

export const SHOP_STATUSES = ["pending", "active", "suspended", "expired"];

const shopSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
    },
    description: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "Lahore" },
    logo: { type: String, default: "" },
    banner: { type: String, default: "" },

    // Delivery cities & charges (whole PKR)
    deliveryCities: [
      {
        city: { type: String, required: true, trim: true },
        fee: { type: Number, required: true, min: 0 },
      },
    ],
    defaultDeliveryFee: { type: Number, default: 250, min: 0 },

    // Business links
    socialLinks: {
      instagram: { type: String, trim: true, default: "" },
      facebook: { type: String, trim: true, default: "" },
      whatsapp: { type: String, trim: true, default: "" },
      website: { type: String, trim: true, default: "" },
    },

    // 4-step seller application details
    businessType: {
      type: String,
      enum: ["individual", "company"],
      default: "individual",
    },
    ntn: { type: String, trim: true, default: "" }, // Required for company
    cnic: {
      number: { type: String, trim: true, default: "" },
      dob: { type: Date },
      frontImage: { type: String, default: "" }, // Private storage path / URL
      backImage: { type: String, default: "" },
    },
    bank: {
      bankName: { type: String, trim: true, default: "" },
      accountTitle: { type: String, trim: true, default: "" },
      iban: { type: String, trim: true, uppercase: true, default: "" },
    },

    // Shop status & moderation
    status: {
      type: String,
      enum: SHOP_STATUSES,
      default: "pending",
    },
    rejectionReason: { type: String, trim: true, default: "" },
    approvedAt: { type: Date },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    expiresAt: { type: Date },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

shopSchema.pre("save", function (next) {
  if (this.isModified("name")) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  }
  next();
});

export default mongoose.model("Shop", shopSchema);