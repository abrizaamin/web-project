import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

const itemSchema = z.object({
  productId: objectId,
  qty: z.number().int().min(1, "Quantity must be at least 1").max(99),
});

export const quoteSchema = z.object({
  body: z.object({
    items: z.array(itemSchema).min(1, "Cart cannot be empty"),
    city: z.string().trim().min(2, "City is required"),
  }),
});

export const createOrderSchema = z.object({
  body: z.object({
    items: z.array(itemSchema).min(1, "Cart cannot be empty"),
    address: z.object({
      fullName: z.string().trim().min(2, "Full name is required"),
      phone: z.string().trim().min(7, "Phone number is required"),
      city: z.string().trim().min(2, "City is required"),
      street: z.string().trim().min(5, "Street address is required"),
    }),
    giftMessage: z.string().trim().max(300).optional().default(""),
    paymentMethod: z.enum(["COD", "JazzCash", "Easypaisa", "Bank"]).optional().default("COD"),
  }),
});

export const updateStatusSchema = z.object({
  body: z.object({
    status: z.enum(["Packed", "Shipped", "Delivered"]),
    tracking: z
      .object({
        courier: z.string().trim().optional(),
        trackingNo: z.string().trim().optional(),
        note: z.string().trim().optional(),
      })
      .optional(),
  }),
});