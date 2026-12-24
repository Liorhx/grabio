import { z } from "zod";
import { ORDER_STATUSES } from "@/types";
import { normalizeIndianPhone } from "@/lib/security/crypto";

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const objectIdSchema = z
  .string()
  .trim()
  .regex(objectIdRegex, "Invalid identifier");

export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((val) => normalizeIndianPhone(val) ?? "")
  .refine((val) => /^[6-9]\d{9}$/.test(val), {
    message: "Enter a valid 10-digit Indian mobile number",
  });

export const indianPincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit Indian PIN code");

export const cartAddSchema = z.object({
  productId: objectIdSchema,
  quantity: z.number().int().min(1).max(20).default(1),
});

export const cartUpdateSchema = z.object({
  productId: objectIdSchema,
  quantity: z.number().int().min(0).max(20),
});

export const addressInputSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name is required")
    .max(100, "Full name is too long"),
  phone: indianPhoneSchema,
  pincode: indianPincodeSchema,
  state: z.string().trim().min(2, "State is required").max(80),
  city: z.string().trim().min(2, "City is required").max(80),
  houseNumber: z
    .string()
    .trim()
    .min(1, "House / building number is required")
    .max(160),
  street: z
    .string()
    .trim()
    .min(3, "Street / locality is required")
    .max(200),
  landmark: z.string().trim().max(160).optional().default(""),
  deliveryInstructions: z.string().trim().max(300).optional().default(""),
});

export const checkoutSchema = addressInputSchema.extend({
  paymentMethod: z.literal("COD").default("COD"),
  idempotencyKey: z
    .string()
    .trim()
    .min(8)
    .max(128)
    .optional(),
});

export const orderRecoveryRequestSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .transform((val) => val.replace(/^#+/, "").trim().toUpperCase())
    .refine((val) => val.length >= 5 && val.length <= 40, {
      message: "Enter a valid order number",
    }),
  phone: indianPhoneSchema,
});

export const orderRecoveryVerifySchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .toUpperCase()
    .min(5, "Order number is required")
    .max(40),
  phone: indianPhoneSchema,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit verification code"),
});

export const customerCancelOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a brief cancellation reason")
    .max(400),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(6, "Password is required").max(200),
});

export const productImageSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1)
    .max(1000)
    .refine(
      (val) =>
        val.startsWith("/api/media/") ||
        val.startsWith("/images/") ||
        val.startsWith("https://"),
      "Image URL must be an uploaded media path, local asset, or HTTPS URL"
    ),
  alt: z.string().trim().min(1).max(160),
  isPrimary: z.boolean().optional().default(false),
});

export const productBaseSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().max(180).optional(),
  sku: z.string().trim().min(2).max(64).toUpperCase(),
  description: z.string().trim().min(10).max(5000),
  shortDescription: z.string().trim().max(300).optional().default(""),
  price: z.number().min(1, "Selling price must be at least ₹1").max(10000000),
  originalPrice: z.number().min(0).max(10000000).optional().nullable(),
  stock: z.number().int().min(0).max(1000000).optional().default(9999),
  categoryId: objectIdSchema,
  images: z
    .array(productImageSchema)
    .min(1, "At least one product image is required")
    .max(20, "A product can have at most 20 images"),
  isPublished: z.boolean().default(false),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
});

export const productInputSchema = productBaseSchema.refine(
  (data) =>
    data.originalPrice === undefined ||
    data.originalPrice === null ||
    data.originalPrice === 0 ||
    data.originalPrice >= data.price,
  {
    message: "Original price must be greater than or equal to selling price",
    path: ["originalPrice"],
  }
);

export const productUpdateSchema = productBaseSchema.partial().refine(
  (data) =>
    data.price === undefined ||
    data.originalPrice === undefined ||
    data.originalPrice === null ||
    data.originalPrice === 0 ||
    data.originalPrice >= data.price,
  {
    message: "Original price must be greater than or equal to selling price",
    path: ["originalPrice"],
  }
);

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(100).optional(),
  description: z.string().trim().max(400).optional().default(""),
  image: z.string().trim().max(500).optional().default(""),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(-1000).max(10000).default(0),
});

export const adminOrderUpdateSchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  notes: z.string().trim().max(500).optional(),
  courierName: z.string().trim().max(100).optional(),
  trackingNumber: z.string().trim().max(100).optional(),
  trackingUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .refine(
      (val) => !val || val.startsWith("https://") || val.startsWith("http://"),
      "Tracking URL must start with http:// or https://"
    ),
  internalNote: z.string().trim().min(1).max(1000).optional(),
  cancellationAction: z.enum(["approve", "reject"]).optional(),
  cancellationAdminNotes: z.string().trim().max(400).optional(),
  refundStatus: z.enum(["None", "Initiated", "Completed"]).optional(),
  refundReference: z.string().trim().max(120).optional(),
  refundAmount: z.number().min(0).max(10000000).optional(),
});
