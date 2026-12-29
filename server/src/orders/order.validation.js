import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

const itemSchema = z.object({
  productId: objectId,
  qty: z.number().int().min(1, "Quantity must be at least 1").max(99),
  color: z.string().trim().optional().default(""),
  size: z.string().trim().optional().default(""),
  notes: z.string().trim().max(300).optional().default(""),
});

export const quoteSchema = z.object({
  items: z.array(itemSchema).min(1, "Cart cannot be empty"),
  city: z.string().trim().min(2, "City is required"),
});

export const createOrderSchema = z.object({
  items: z.array(itemSchema).min(1, "Cart cannot be empty"),
  address: z.object({
    fullName: z.string().trim().optional().default(""),
    phone: z.string().trim().min(7, "Phone number is required"),
    city: z.string().trim().min(2, "City is required"),
    street: z.string().trim().min(5, "Street address is required"),
  }),
  giftMessage: z.string().trim().max(300).optional().default(""),
  paymentMethod: z
    .enum(["cod", "COD", "jazzcash", "easypaisa", "bank", "JazzCash", "Easypaisa", "Bank"])
    .optional()
    .default("cod"),
});

export const updateStatusSchema = z.object({
  status: z.enum(["Packed", "Shipped", "Delivered"]),
  tracking: z
    .object({
      courier: z.string().trim().optional(),
      trackingNo: z.string().trim().optional(),
      note: z.string().trim().optional(),
    })
    .optional(),
});