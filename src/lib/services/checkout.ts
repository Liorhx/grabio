import { connectDB } from "@/lib/db/connect";
import { Cart } from "@/models/Cart";
import { Order, type IOrderItemSnapshot } from "@/models/Order";
import { Product } from "@/models/Product";
import { hashPhone } from "@/lib/security/crypto";
import { sanitizeText } from "@/lib/security/sanitize";
import {
  calculateShippingFee,
  generateOrderNumber,
} from "@/lib/utils/format";
import { serializeOrder } from "@/lib/services/orders";
import { saveGuestAddress } from "@/lib/services/addresses";
import type { OrderDTO } from "@/types";
import type { z } from "zod";
import type { checkoutSchema } from "@/lib/validation/schemas";

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export class CheckoutError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

interface DecrementedItem {
  productId: string;
  quantity: number;
}

async function rollbackStockDecrements(items: DecrementedItem[]) {
  for (const dec of items) {
    await Product.updateOne(
      { _id: dec.productId },
      { $inc: { stock: dec.quantity, soldCount: -dec.quantity } }
    );
  }
}

/**
 * Concurrency-safe, idempotent COD checkout.
 * - Never trusts prices sent by the browser.
 * - Atomically validates and decrements stock per item with rollback on failure.
 * - Clears cart ONLY after successful Order creation.
 */
export async function placeGuestOrder(params: {
  guestId: string;
  input: CheckoutInput;
}): Promise<{ order: OrderDTO; isDuplicate: boolean }> {
  await connectDB();

  const { guestId, input } = params;

  // 1. Idempotency check to prevent duplicate orders from repeated clicks/retries
  if (input.idempotencyKey) {
    const scopedIdempotencyKey = `${guestId}:${input.idempotencyKey}`;
    const existing = await Order.findOne({
      idempotencyKey: scopedIdempotencyKey,
      guestId,
    }).lean();

    if (existing) {
      return {
        order: serializeOrder(existing as unknown as Record<string, unknown>),
        isDuplicate: true,
      };
    }
  }

  // 2. Load server-side Cart as the source of truth
  const cart = await Cart.findOne({ guestId }).lean();
  if (!cart || cart.items.length === 0) {
    throw new CheckoutError("Your cart is empty", 400);
  }

  // 3. Load live products and verify availability & server pricing
  const productIds = cart.items.map((item) => item.productId);
  const products = await Product.find({
    _id: { $in: productIds },
    isPublished: true,
    isActive: true,
  }).lean();

  const productMap = new Map(products.map((p) => [String(p._id), p]));

  const snapshotItems: IOrderItemSnapshot[] = [];
  let subtotal = 0;

  for (const cartItem of cart.items) {
    const prod = productMap.get(String(cartItem.productId));
    if (!prod) {
      throw new CheckoutError(
        "One or more items in your cart are no longer available",
        409
      );
    }
    if (prod.stock < cartItem.quantity) {
      throw new CheckoutError(
        `Insufficient stock for "${prod.name}". Only ${prod.stock} left.`,
        409
      );
    }

    const lineTotal = prod.price * cartItem.quantity;
    subtotal += lineTotal;

    const primaryImage =
      prod.images?.find((img) => img.isPrimary)?.url ||
      prod.images?.[0]?.url ||
      "/images/placeholder-product.svg";

    snapshotItems.push({
      productId: prod._id,
      name: prod.name,
      sku: prod.sku,
      image: primaryImage,
      unitPrice: prod.price,
      originalPrice: prod.originalPrice,
      quantity: cartItem.quantity,
      lineTotal,
    });
  }

  const shippingFee = calculateShippingFee(subtotal);
  const totalAmount = subtotal + shippingFee;

  // 4. Atomic concurrency-safe stock decrement
  const decremented: DecrementedItem[] = [];
  try {
    for (const item of snapshotItems) {
      const updated = await Product.findOneAndUpdate(
        {
          _id: item.productId,
          isPublished: true,
          isActive: true,
          stock: { $gte: item.quantity },
        },
        {
          $inc: {
            stock: -item.quantity,
            soldCount: item.quantity,
          },
        },
        { returnDocument: "after" }
      );

      if (!updated) {
        await rollbackStockDecrements(decremented);
        throw new CheckoutError(
          `"${item.name}" went out of stock while placing your order. Please review your cart.`,
          409
        );
      }

      decremented.push({
        productId: String(item.productId),
        quantity: item.quantity,
      });
    }
  } catch (err) {
    if (err instanceof CheckoutError) throw err;
    await rollbackStockDecrements(decremented);
    throw new CheckoutError("Failed to reserve product stock", 500);
  }

  // 5. Generate unique order number and persist Order
  let orderNumber = generateOrderNumber();
  for (let attempt = 0; attempt < 3; attempt++) {
    const exists = await Order.exists({ orderNumber });
    if (!exists) break;
    orderNumber = generateOrderNumber();
  }

  const scopedKey = input.idempotencyKey
    ? `${guestId}:${input.idempotencyKey}`
    : undefined;

  let createdOrder;
  try {
    createdOrder = await Order.create({
      orderNumber,
      guestId,
      idempotencyKey: scopedKey,
      items: snapshotItems,
      subtotal,
      shippingFee,
      totalAmount,
      paymentMethod: "COD",
      paymentStatus: "Pending",
      status: "Pending",
      statusHistory: [
        {
          previousStatus: null,
          newStatus: "Pending",
          changedAt: new Date(),
          changedBy: "system",
          notes: "Order placed via Cash on Delivery",
        },
      ],
      shippingAddress: {
        fullName: sanitizeText(input.fullName, 100),
        phone: input.phone,
        phoneHash: hashPhone(input.phone),
        pincode: input.pincode,
        state: sanitizeText(input.state, 80),
        city: sanitizeText(input.city, 80),
        houseNumber: sanitizeText(input.houseNumber, 160),
        street: sanitizeText(input.street, 200),
        landmark: sanitizeText(input.landmark ?? "", 160),
        deliveryInstructions: sanitizeText(input.deliveryInstructions ?? "", 300),
      },
      refund: { status: "None" },
      internalNotes: [],
    });
  } catch (err: unknown) {
    // Handle concurrent duplicate idempotencyKey race
    const mongoErr = err as { code?: number };
    await rollbackStockDecrements(decremented);

    if (mongoErr?.code === 11000 && scopedKey) {
      const existing = await Order.findOne({
        idempotencyKey: scopedKey,
        guestId,
      }).lean();
      if (existing) {
        return {
          order: serializeOrder(existing as unknown as Record<string, unknown>),
          isDuplicate: true,
        };
      }
    }

    throw new CheckoutError(
      "Could not complete order creation. No charges were made.",
      500
    );
  }

  // 6. Save address to current guest session for faster future checkouts
  await saveGuestAddress(guestId, {
    fullName: input.fullName,
    phone: input.phone,
    pincode: input.pincode,
    state: input.state,
    city: input.city,
    houseNumber: input.houseNumber,
    street: input.street,
    landmark: input.landmark,
    deliveryInstructions: input.deliveryInstructions,
  }).catch((err) => {
    console.error("Non-fatal: failed to save address to session:", err);
  });

  // 7. Clear cart ONLY after successful order creation
  await Cart.updateOne({ guestId }, { $set: { items: [] } });

  return {
    order: serializeOrder(
      createdOrder.toObject() as unknown as Record<string, unknown>
    ),
    isDuplicate: false,
  };
}
