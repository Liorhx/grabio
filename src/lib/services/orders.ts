import crypto from "crypto";
import { connectDB } from "@/lib/db/connect";
import { Order } from "@/models/Order";
import { RecoveryChallenge } from "@/models/RecoveryChallenge";
import {
  hashPhone,
  hmacSha256,
  timingSafeEqualHex,
} from "@/lib/security/crypto";
import { sanitizeText } from "@/lib/security/sanitize";
import {
  CANCELLABLE_BY_CUSTOMER_STATUSES,
  type OrderDTO,
  type OrderStatus,
} from "@/types";

export class OrderServiceError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function serializeOrder(doc: Record<string, unknown>): OrderDTO {
  const addr = (doc.shippingAddress ?? {}) as Record<string, unknown>;
  const shipment = doc.shipment as Record<string, unknown> | undefined;
  const cancellation = doc.cancellation as Record<string, unknown> | undefined;
  const refund = doc.refund as Record<string, unknown> | undefined;

  const serializedItems = Array.isArray(doc.items)
    ? doc.items.map((item: Record<string, unknown>) => ({
        productId: String(item.productId),
        name: String(item.name),
        sku: String(item.sku),
        image: String(item.image || ""),
        unitPrice: Number(item.unitPrice),
        originalPrice:
          item.originalPrice !== undefined && item.originalPrice !== null
            ? Number(item.originalPrice)
            : undefined,
        quantity: Number(item.quantity),
        lineTotal: Number(item.lineTotal),
      }))
    : [];

  const totalSavings = serializedItems.reduce((sum, item) => {
    if (item.originalPrice && item.originalPrice > item.unitPrice) {
      return sum + (item.originalPrice - item.unitPrice) * item.quantity;
    }
    return sum;
  }, 0);

  return {
    _id: String(doc._id),
    orderNumber: String(doc.orderNumber),
    items: serializedItems,
    subtotal: Number(doc.subtotal),
    totalSavings,
    shippingFee: Number(doc.shippingFee),
    totalAmount: Number(doc.totalAmount),
    paymentMethod: "COD",
    paymentStatus: (doc.paymentStatus as "Pending" | "Paid" | "Refunded") || "Pending",
    status: doc.status as OrderStatus,
    statusHistory: Array.isArray(doc.statusHistory)
      ? doc.statusHistory.map((h: Record<string, unknown>) => ({
          previousStatus: (h.previousStatus as OrderStatus | null) ?? null,
          newStatus: h.newStatus as OrderStatus,
          changedAt: new Date(h.changedAt as string).toISOString(),
          changedBy: String(h.changedBy),
          notes: h.notes ? String(h.notes) : undefined,
        }))
      : [],
    shippingAddress: {
      fullName: String(addr.fullName || ""),
      phone: String(addr.phone || ""),
      pincode: String(addr.pincode || ""),
      state: String(addr.state || ""),
      city: String(addr.city || ""),
      houseNumber: String(addr.houseNumber || ""),
      street: String(addr.street || ""),
      landmark: addr.landmark ? String(addr.landmark) : "",
      deliveryInstructions: addr.deliveryInstructions
        ? String(addr.deliveryInstructions)
        : "",
    },
    shipment: shipment
      ? {
          courierName: shipment.courierName ? String(shipment.courierName) : undefined,
          trackingNumber: shipment.trackingNumber
            ? String(shipment.trackingNumber)
            : undefined,
          trackingUrl: shipment.trackingUrl ? String(shipment.trackingUrl) : undefined,
          shippedAt: shipment.shippedAt
            ? new Date(shipment.shippedAt as string).toISOString()
            : undefined,
        }
      : undefined,
    cancellation: cancellation
      ? {
          requestedAt: cancellation.requestedAt
            ? new Date(cancellation.requestedAt as string).toISOString()
            : undefined,
          reason: cancellation.reason ? String(cancellation.reason) : undefined,
          resolution: cancellation.resolution as
            | "Pending"
            | "Approved"
            | "Rejected"
            | undefined,
          resolvedAt: cancellation.resolvedAt
            ? new Date(cancellation.resolvedAt as string).toISOString()
            : undefined,
          adminNotes: cancellation.adminNotes
            ? String(cancellation.adminNotes)
            : undefined,
        }
      : undefined,
    refund: refund
      ? {
          status: refund.status as "None" | "Initiated" | "Completed" | undefined,
          reference: refund.reference ? String(refund.reference) : undefined,
          amount:
            refund.amount !== undefined && refund.amount !== null
              ? Number(refund.amount)
              : undefined,
          refundedAt: refund.refundedAt
            ? new Date(refund.refundedAt as string).toISOString()
            : undefined,
        }
      : undefined,
    createdAt: new Date(doc.createdAt as string).toISOString(),
    updatedAt: new Date(doc.updatedAt as string).toISOString(),
  };
}

export async function getGuestOrders(guestId: string): Promise<OrderDTO[]> {
  await connectDB();
  const docs = await Order.find({ guestId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  return docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>));
}

export async function getAuthorizedOrder(params: {
  orderNumber: string;
  guestId?: string | null;
  recoveredOrderNumbers?: string[];
}): Promise<OrderDTO | null> {
  await connectDB();
  const normalizedOrder = params.orderNumber.trim().toUpperCase();

  const order = await Order.findOne({ orderNumber: normalizedOrder }).lean();
  if (!order) return null;

  const ownsViaSession = Boolean(params.guestId && order.guestId === params.guestId);
  const ownsViaRecovery = Boolean(
    params.recoveredOrderNumbers?.includes(normalizedOrder)
  );

  if (!ownsViaSession && !ownsViaRecovery) {
    return null;
  }

  return serializeOrder(order as unknown as Record<string, unknown>);
}

export async function requestOrderCancellation(params: {
  orderNumber: string;
  guestId?: string | null;
  recoveredOrderNumbers?: string[];
  reason: string;
}): Promise<OrderDTO> {
  await connectDB();
  const normalizedOrder = params.orderNumber.trim().toUpperCase();
  const order = await Order.findOne({ orderNumber: normalizedOrder });

  if (!order) {
    throw new OrderServiceError("Order not found", 404);
  }

  const ownsViaSession = Boolean(params.guestId && order.guestId === params.guestId);
  const ownsViaRecovery = Boolean(
    params.recoveredOrderNumbers?.includes(normalizedOrder)
  );

  if (!ownsViaSession && !ownsViaRecovery) {
    throw new OrderServiceError("Unauthorized order access", 403);
  }

  if (!CANCELLABLE_BY_CUSTOMER_STATUSES.includes(order.status)) {
    throw new OrderServiceError(
      `Order in "${order.status}" status cannot be cancelled online`,
      409
    );
  }

  const previousStatus = order.status;
  order.status = "Cancellation Requested";
  order.cancellation = {
    requestedAt: new Date(),
    reason: sanitizeText(params.reason, 400),
    resolution: "Pending",
  };
  order.statusHistory.push({
    previousStatus,
    newStatus: "Cancellation Requested",
    changedAt: new Date(),
    changedBy: "customer",
    notes: sanitizeText(params.reason, 300),
  });

  await order.save();
  return serializeOrder(order.toObject() as unknown as Record<string, unknown>);
}

/**
 * Generates a 6-digit phone ownership verification challenge for order recovery.
 * Never reveals whether an order number exists in the response.
 */
export async function requestOrderRecoveryChallenge(params: {
  orderNumber: string;
  phone: string;
}): Promise<{ issued: boolean; demoOtp?: string }> {
  await connectDB();
  const normalizedOrder = params.orderNumber.trim().toUpperCase();
  const phoneHash = hashPhone(params.phone);

  const order = await Order.findOne({
    orderNumber: normalizedOrder,
    "shippingAddress.phoneHash": phoneHash,
  })
    .select("orderNumber shippingAddress.phone")
    .lean();

  if (!order) {
    return { issued: false };
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = hmacSha256(`recovery:${normalizedOrder}:${phoneHash}:${otp}`);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  await RecoveryChallenge.deleteMany({
    orderNumber: normalizedOrder,
    phoneHash,
  });

  await RecoveryChallenge.create({
    orderNumber: normalizedOrder,
    phoneHash,
    otpHash,
    attempts: 0,
    expiresAt,
  });

  const webhookUrl = process.env.RECOVERY_OTP_WEBHOOK_URL;
  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.RECOVERY_OTP_WEBHOOK_TOKEN
            ? { Authorization: `Bearer ${process.env.RECOVERY_OTP_WEBHOOK_TOKEN}` }
            : {}),
        },
        body: JSON.stringify({
          phone: params.phone,
          orderNumber: normalizedOrder,
          otp,
        }),
      });
    } catch (err) {
      console.error("Failed to dispatch recovery OTP webhook:", err);
    }
  } else {
    console.info(
      `[GRABIO RECOVERY OTP] Order=${normalizedOrder} Phone=******${params.phone.slice(-4)} OTP=${otp}`
    );
  }

  const allowDemoOtp =
    process.env.ALLOW_DEMO_OTP === "true" ||
    process.env.NODE_ENV !== "production";

  return {
    issued: true,
    ...(allowDemoOtp ? { demoOtp: otp } : {}),
  };
}

export async function verifyOrderRecoveryChallenge(params: {
  orderNumber: string;
  phone: string;
  otp: string;
}): Promise<OrderDTO> {
  await connectDB();
  const normalizedOrder = params.orderNumber.trim().toUpperCase();
  const phoneHash = hashPhone(params.phone);

  const challenge = await RecoveryChallenge.findOne({
    orderNumber: normalizedOrder,
    phoneHash,
    expiresAt: { $gt: new Date() },
  });

  if (!challenge) {
    throw new OrderServiceError(
      "Invalid or expired verification code. Please request a new code.",
      400
    );
  }

  if (challenge.attempts >= 5) {
    await RecoveryChallenge.deleteOne({ _id: challenge._id });
    throw new OrderServiceError(
      "Too many failed attempts. Please request a new verification code.",
      429
    );
  }

  const expectedHash = hmacSha256(
    `recovery:${normalizedOrder}:${phoneHash}:${params.otp.trim()}`
  );

  if (!timingSafeEqualHex(challenge.otpHash, expectedHash)) {
    challenge.attempts += 1;
    await challenge.save();
    throw new OrderServiceError("Incorrect verification code", 400);
  }

  await RecoveryChallenge.deleteOne({ _id: challenge._id });

  const order = await Order.findOne({
    orderNumber: normalizedOrder,
    "shippingAddress.phoneHash": phoneHash,
  }).lean();

  if (!order) {
    throw new OrderServiceError("Order not found", 404);
  }

  return serializeOrder(order as unknown as Record<string, unknown>);
}

/**
 * Simple 1-step order lookup requiring both Order Number and matching
 * registered Mobile Number (hashed), with rate limiting at the route layer.
 * Never exposes order details from an order number alone.
 */
export async function trackOrderByPhone(params: {
  orderNumber: string;
  phone: string;
}): Promise<OrderDTO> {
  await connectDB();
  const normalizedOrder = params.orderNumber.trim().toUpperCase();
  const phoneHash = hashPhone(params.phone);

  const order = await Order.findOne({
    orderNumber: normalizedOrder,
    "shippingAddress.phoneHash": phoneHash,
  }).lean();

  if (!order) {
    throw new OrderServiceError(
      "No matching order found for these details.",
      404
    );
  }

  return serializeOrder(order as unknown as Record<string, unknown>);
}
