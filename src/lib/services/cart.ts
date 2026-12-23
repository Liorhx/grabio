import mongoose from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { Cart } from "@/models/Cart";
import { Product } from "@/models/Product";
import { calculateShippingFee } from "@/lib/utils/format";
import {
  type CartItemClient,
  type CartSummaryDTO,
} from "@/types";

export class CartError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function buildCartSummary(guestId: string): Promise<CartSummaryDTO> {
  await connectDB();
  const cart = await Cart.findOne({ guestId }).lean();

  if (!cart || cart.items.length === 0) {
    return {
      items: [],
      itemCount: 0,
      subtotal: 0,
      totalSavings: 0,
      shippingFee: 0,
      totalAmount: 0,
      freeShippingRemaining: 0,
      hasUnavailableItems: false,
    };
  }

  const productIds = cart.items.map((i) => i.productId);
  const products = await Product.find({ _id: { $in: productIds } })
    .select("name slug sku price originalPrice stock images isPublished isActive")
    .lean();

  const productMap = new Map(products.map((p) => [String(p._id), p]));

  const items: CartItemClient[] = [];
  let subtotal = 0;
  let totalSavings = 0;
  let itemCount = 0;
  let hasUnavailableItems = false;

  for (const item of cart.items) {
    const product = productMap.get(String(item.productId));
    if (!product) {
      hasUnavailableItems = true;
      continue;
    }

    const isAvailable =
      Boolean(product.isPublished) &&
      Boolean(product.isActive) &&
      product.stock >= item.quantity &&
      product.stock > 0;

    if (!isAvailable) {
      hasUnavailableItems = true;
    }

    const primaryImage =
      product.images?.find((img) => img.isPrimary)?.url ||
      product.images?.[0]?.url ||
      "/images/placeholder-product.svg";

    const qty = Math.max(1, item.quantity);
    if (product.isPublished && product.isActive && product.stock > 0) {
      const effectiveQty = Math.min(qty, product.stock);
      subtotal += product.price * effectiveQty;
      if (product.originalPrice && product.originalPrice > product.price) {
        totalSavings += (product.originalPrice - product.price) * effectiveQty;
      }
      itemCount += effectiveQty;
    }

    items.push({
      productId: String(product._id),
      slug: product.slug,
      name: product.name,
      sku: product.sku,
      image: primaryImage,
      price: product.price,
      originalPrice: product.originalPrice,
      stock: product.stock,
      quantity: qty,
      isAvailable,
    });
  }

  const shippingFee = calculateShippingFee(subtotal);
  const totalAmount = subtotal + shippingFee;

  return {
    items,
    itemCount,
    subtotal,
    totalSavings,
    shippingFee,
    totalAmount,
    freeShippingRemaining: 0,
    hasUnavailableItems,
  };
}

export async function addToGuestCart(
  guestId: string,
  productId: string,
  quantity: number
): Promise<CartSummaryDTO> {
  await connectDB();

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new CartError("Invalid product ID", 400);
  }

  const product = await Product.findOne({
    _id: productId,
    isPublished: true,
    isActive: true,
  }).lean();

  if (!product) {
    throw new CartError("Product not found or unavailable", 404);
  }

  if (product.stock < 1) {
    throw new CartError("This product is currently out of stock", 409);
  }

  let cart = await Cart.findOne({ guestId });
  if (!cart) {
    cart = new Cart({
      guestId,
      items: [],
      expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    });
  }

  const existingIndex = cart.items.findIndex(
    (item) => String(item.productId) === productId
  );

  const currentQty = existingIndex >= 0 ? cart.items[existingIndex].quantity : 0;
  const targetQty = currentQty + quantity;

  if (targetQty > product.stock) {
    throw new CartError(
      `Only ${product.stock} unit(s) available in stock`,
      409
    );
  }
  if (targetQty > 20) {
    throw new CartError("Maximum 20 units per product allowed in a single order", 400);
  }

  if (existingIndex >= 0) {
    cart.items[existingIndex].quantity = targetQty;
  } else {
    cart.items.push({
      productId: new mongoose.Types.ObjectId(productId),
      quantity: targetQty,
      addedAt: new Date(),
    });
  }

  cart.expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
  await cart.save();

  return buildCartSummary(guestId);
}

export async function updateGuestCartItem(
  guestId: string,
  productId: string,
  quantity: number
): Promise<CartSummaryDTO> {
  await connectDB();

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new CartError("Invalid product ID", 400);
  }

  const cart = await Cart.findOne({ guestId });
  if (!cart) {
    return buildCartSummary(guestId);
  }

  if (quantity === 0) {
    cart.items = cart.items.filter(
      (item) => String(item.productId) !== productId
    );
    cart.expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
    await cart.save();
    return buildCartSummary(guestId);
  }

  const product = await Product.findOne({
    _id: productId,
    isPublished: true,
    isActive: true,
  }).lean();

  if (!product) {
    throw new CartError("Product is no longer available", 404);
  }
  if (quantity > product.stock) {
    throw new CartError(
      `Only ${product.stock} unit(s) available in stock`,
      409
    );
  }
  if (quantity > 20) {
    throw new CartError("Maximum 20 units per product allowed", 400);
  }

  const idx = cart.items.findIndex(
    (item) => String(item.productId) === productId
  );

  if (idx >= 0) {
    cart.items[idx].quantity = quantity;
  } else {
    cart.items.push({
      productId: new mongoose.Types.ObjectId(productId),
      quantity,
      addedAt: new Date(),
    });
  }

  cart.expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
  await cart.save();
  return buildCartSummary(guestId);
}

export async function clearGuestCart(guestId: string): Promise<void> {
  await connectDB();
  await Cart.updateOne({ guestId }, { $set: { items: [] } });
}
