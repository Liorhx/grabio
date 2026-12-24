import mongoose from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { AdminActivity } from "@/models/AdminActivity";
import { Category } from "@/models/Category";
import { Order } from "@/models/Order";
import { Product } from "@/models/Product";
import { logAdminActivity, type AdminSession } from "@/lib/auth/admin-auth";
import { escapeRegex, sanitizeText, slugify } from "@/lib/security/sanitize";
import { serializeProduct } from "@/lib/services/catalog";
import { serializeOrder } from "@/lib/services/orders";
import type { OrderStatus } from "@/types";
import type { z } from "zod";
import type {
  adminOrderUpdateSchema,
  categoryInputSchema,
  productInputSchema,
} from "@/lib/validation/schemas";

export class AdminServiceError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function getDashboardMetrics() {
  await connectDB();

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    totalOrders,
    todaysOrders,
    pendingOrders,
    deliveredOrders,
    cancelledOrders,
    revenueAgg,
    recentOrdersDocs,
    totalProducts,
    lowStockProducts,
  ] = await Promise.all([
    Order.countDocuments({}),
    Order.countDocuments({ createdAt: { $gte: startOfToday } }),
    Order.countDocuments({
      status: {
        $in: [
          "Pending",
          "Confirmed",
          "Processing",
          "Submitted to Supplier",
          "Cancellation Requested",
        ],
      },
    }),
    Order.countDocuments({ status: "Delivered" }),
    Order.countDocuments({ status: "Cancelled" }),
    Order.aggregate<{ totalRevenue: number }>([
      {
        $match: {
          status: { $nin: ["Cancelled", "Refunded"] },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$totalAmount" },
        },
      },
    ]),
    Order.find({}).sort({ createdAt: -1 }).limit(10).lean(),
    Product.countDocuments({ isActive: true }),
    Product.countDocuments({ isActive: true, stock: { $lte: 5 } }),
  ]);

  return {
    metrics: {
      totalOrders,
      todaysOrders,
      totalRevenue: revenueAgg[0]?.totalRevenue ?? 0,
      pendingOrders,
      deliveredOrders,
      cancelledOrders,
      totalProducts,
      lowStockProducts,
    },
    recentOrders: recentOrdersDocs.map((d) =>
      serializeOrder(d as unknown as Record<string, unknown>)
    ),
  };
}

export async function listAdminProducts(params: {
  search?: string;
  includeArchived?: boolean;
  page?: number;
  limit?: number;
}) {
  await connectDB();
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (!params.includeArchived) {
    filter.isActive = true;
  }
  if (params.search && params.search.trim()) {
    const rx = new RegExp(escapeRegex(params.search.trim()), "i");
    filter.$or = [{ name: rx }, { sku: rx }];
  }

  const [docs, total] = await Promise.all([
    Product.find(filter)
      .populate("category", "name slug isActive sortOrder")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  return {
    products: docs.map((d) =>
      serializeProduct(d as unknown as Record<string, unknown>)
    ),
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}

export async function createAdminProduct(
  admin: AdminSession,
  input: z.infer<typeof productInputSchema>,
  ipAddress?: string
) {
  await connectDB();
  const categoryExists = await Category.exists({ _id: input.categoryId });
  if (!categoryExists) {
    throw new AdminServiceError("Selected category does not exist", 400);
  }

  const baseSlug = slugify(input.slug || input.name) || `product-${Date.now()}`;
  let slug = baseSlug;
  if (await Product.exists({ slug })) {
    slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
  }

  const existingSku = await Product.exists({ sku: input.sku.toUpperCase() });
  if (existingSku) {
    throw new AdminServiceError("A product with this SKU already exists", 409);
  }

  const doc = await Product.create({
    name: sanitizeText(input.name, 160),
    slug,
    sku: input.sku.toUpperCase(),
    description: sanitizeText(input.description, 5000),
    shortDescription: sanitizeText(input.shortDescription ?? "", 300),
    price: input.price,
    originalPrice:
      input.originalPrice && input.originalPrice > 0
        ? input.originalPrice
        : undefined,
    stock: input.stock ?? 9999,
    category: new mongoose.Types.ObjectId(input.categoryId),
    images: input.images,
    isPublished: input.isPublished,
    isActive: input.isActive,
    isFeatured: input.isFeatured,
    tags: input.tags,
  });

  const populated = await Product.findById(doc._id)
    .populate("category", "name slug isActive sortOrder")
    .lean();

  await logAdminActivity({
    admin,
    action: "PRODUCT_CREATED",
    entityType: "Product",
    entityId: String(doc._id),
    summary: `Created product ${doc.name} (${doc.sku})`,
    ipAddress,
  });

  return serializeProduct(populated as unknown as Record<string, unknown>);
}

export async function updateAdminProduct(
  admin: AdminSession,
  productId: string,
  input: Partial<z.infer<typeof productInputSchema>>,
  ipAddress?: string
) {
  await connectDB();
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new AdminServiceError("Invalid product ID", 400);
  }

  const product = await Product.findById(productId);
  if (!product) {
    throw new AdminServiceError("Product not found", 404);
  }

  if (input.name !== undefined) product.name = sanitizeText(input.name, 160);
  if (input.sku !== undefined) product.sku = input.sku.toUpperCase();
  if (input.description !== undefined) {
    product.description = sanitizeText(input.description, 5000);
  }
  if (input.shortDescription !== undefined) {
    product.shortDescription = sanitizeText(input.shortDescription, 300);
  }
  if (input.price !== undefined) product.price = input.price;
  if (input.originalPrice !== undefined) {
    product.originalPrice =
      input.originalPrice && input.originalPrice > 0
        ? input.originalPrice
        : undefined;
  }
  if (input.stock !== undefined) product.stock = input.stock;
  if (input.categoryId !== undefined) {
    product.category = new mongoose.Types.ObjectId(input.categoryId);
  }
  if (input.images !== undefined) product.images = input.images;
  if (input.isPublished !== undefined) product.isPublished = input.isPublished;
  if (input.isActive !== undefined) product.isActive = input.isActive;
  if (input.isFeatured !== undefined) product.isFeatured = input.isFeatured;
  if (input.tags !== undefined) product.tags = input.tags;

  await product.save();

  const populated = await Product.findById(product._id)
    .populate("category", "name slug isActive sortOrder")
    .lean();

  await logAdminActivity({
    admin,
    action: "PRODUCT_UPDATED",
    entityType: "Product",
    entityId: String(product._id),
    summary: `Updated product ${product.name} (${product.sku})`,
    ipAddress,
  });

  return serializeProduct(populated as unknown as Record<string, unknown>);
}

export async function archiveOrDeleteProduct(
  admin: AdminSession,
  productId: string,
  hardDelete = false,
  ipAddress?: string
) {
  await connectDB();
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new AdminServiceError("Invalid product ID", 400);
  }

  const product = await Product.findById(productId);
  if (!product) {
    throw new AdminServiceError("Product not found", 404);
  }

  const hasOrders = await Order.exists({ "items.productId": product._id });

  if (hardDelete && !hasOrders) {
    await Product.deleteOne({ _id: product._id });
    await logAdminActivity({
      admin,
      action: "PRODUCT_DELETED",
      entityType: "Product",
      entityId: productId,
      summary: `Deleted product ${product.name} (${product.sku})`,
      ipAddress,
    });
    return { deleted: true, archived: false };
  }

  product.isActive = false;
  product.isPublished = false;
  await product.save();

  await logAdminActivity({
    admin,
    action: "PRODUCT_ARCHIVED",
    entityType: "Product",
    entityId: productId,
    summary: `Archived product ${product.name} (${product.sku})`,
    ipAddress,
  });

  return { deleted: false, archived: true };
}

export async function listAdminCategories() {
  await connectDB();
  return Category.find({}).sort({ sortOrder: 1, name: 1 }).lean();
}

export async function createAdminCategory(
  admin: AdminSession,
  input: z.infer<typeof categoryInputSchema>,
  ipAddress?: string
) {
  await connectDB();
  const slug = slugify(input.slug || input.name);
  if (!slug) {
    throw new AdminServiceError("Invalid category name", 400);
  }
  if (await Category.exists({ slug })) {
    throw new AdminServiceError("Category slug already exists", 409);
  }

  const doc = await Category.create({
    name: sanitizeText(input.name, 80),
    slug,
    description: sanitizeText(input.description ?? "", 400),
    image: input.image || "",
    isActive: input.isActive,
    sortOrder: input.sortOrder,
  });

  await logAdminActivity({
    admin,
    action: "CATEGORY_CREATED",
    entityType: "Category",
    entityId: String(doc._id),
    summary: `Created category ${doc.name}`,
    ipAddress,
  });

  return doc.toObject();
}

export async function updateAdminCategory(
  admin: AdminSession,
  categoryId: string,
  input: Partial<z.infer<typeof categoryInputSchema>>,
  ipAddress?: string
) {
  await connectDB();
  if (!mongoose.Types.ObjectId.isValid(categoryId)) {
    throw new AdminServiceError("Invalid category ID", 400);
  }

  const cat = await Category.findById(categoryId);
  if (!cat) {
    throw new AdminServiceError("Category not found", 404);
  }

  if (input.name !== undefined) cat.name = sanitizeText(input.name, 80);
  if (input.slug !== undefined && input.slug.trim()) {
    cat.slug = slugify(input.slug);
  }
  if (input.description !== undefined) {
    cat.description = sanitizeText(input.description, 400);
  }
  if (input.image !== undefined) cat.image = input.image;
  if (input.isActive !== undefined) cat.isActive = input.isActive;
  if (input.sortOrder !== undefined) cat.sortOrder = input.sortOrder;

  await cat.save();

  await logAdminActivity({
    admin,
    action: "CATEGORY_UPDATED",
    entityType: "Category",
    entityId: String(cat._id),
    summary: `Updated category ${cat.name}`,
    ipAddress,
  });

  return cat.toObject();
}

export async function listAdminOrders(params: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  await connectDB();
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (params.status && params.status !== "ALL") {
    filter.status = params.status;
  }
  if (params.search && params.search.trim()) {
    const rx = new RegExp(escapeRegex(params.search.trim()), "i");
    filter.$or = [
      { orderNumber: rx },
      { "shippingAddress.fullName": rx },
      { "shippingAddress.phone": rx },
    ];
  }

  const [docs, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Order.countDocuments(filter),
  ]);

  return {
    orders: docs.map((d) =>
      serializeOrder(d as unknown as Record<string, unknown>)
    ),
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getAdminOrderById(idOrNumber: string) {
  await connectDB();
  const query = mongoose.Types.ObjectId.isValid(idOrNumber)
    ? { _id: idOrNumber }
    : { orderNumber: idOrNumber.toUpperCase() };

  const doc = await Order.findOne(query).lean();
  if (!doc) return null;

  return {
    ...serializeOrder(doc as unknown as Record<string, unknown>),
    guestId: doc.guestId,
    internalNotes: (doc.internalNotes || []).map((n) => ({
      note: n.note,
      author: n.author,
      createdAt: new Date(n.createdAt).toISOString(),
    })),
  };
}

export async function updateAdminOrder(
  admin: AdminSession,
  idOrNumber: string,
  input: z.infer<typeof adminOrderUpdateSchema>,
  ipAddress?: string
) {
  await connectDB();
  const query = mongoose.Types.ObjectId.isValid(idOrNumber)
    ? { _id: idOrNumber }
    : { orderNumber: idOrNumber.toUpperCase() };

  const order = await Order.findOne(query);
  if (!order) {
    throw new AdminServiceError("Order not found", 404);
  }

  const changes: string[] = [];

  if (input.cancellationAction === "approve") {
    if (order.status !== "Cancellation Requested") {
      throw new AdminServiceError(
        "Order does not have a pending cancellation request",
        400
      );
    }
    const prev = order.status;
    order.status = "Cancelled";
    order.cancellation = {
      ...order.cancellation,
      resolution: "Approved",
      resolvedBy: admin.email,
      resolvedAt: new Date(),
      adminNotes: sanitizeText(input.cancellationAdminNotes ?? "", 400),
    };
    order.statusHistory.push({
      previousStatus: prev,
      newStatus: "Cancelled",
      changedAt: new Date(),
      changedBy: admin.email,
      notes: input.cancellationAdminNotes || "Cancellation request approved",
    });
    // Restore stock for cancelled order items
    for (const item of order.items) {
      await Product.updateOne(
        { _id: item.productId },
        { $inc: { stock: item.quantity, soldCount: -item.quantity } }
      );
    }
    changes.push("approved cancellation & restored stock");
  } else if (input.cancellationAction === "reject") {
    if (order.status !== "Cancellation Requested") {
      throw new AdminServiceError(
        "Order does not have a pending cancellation request",
        400
      );
    }
    const prev = order.status;
    const targetStatus: OrderStatus = input.status || "Confirmed";
    order.status = targetStatus;
    order.cancellation = {
      ...order.cancellation,
      resolution: "Rejected",
      resolvedBy: admin.email,
      resolvedAt: new Date(),
      adminNotes: sanitizeText(input.cancellationAdminNotes ?? "", 400),
    };
    order.statusHistory.push({
      previousStatus: prev,
      newStatus: targetStatus,
      changedAt: new Date(),
      changedBy: admin.email,
      notes: input.cancellationAdminNotes || "Cancellation request rejected",
    });
    changes.push(`rejected cancellation -> ${targetStatus}`);
  } else if (input.status && input.status !== order.status) {
    const prev = order.status;
    order.status = input.status;
    order.statusHistory.push({
      previousStatus: prev,
      newStatus: input.status,
      changedAt: new Date(),
      changedBy: admin.email,
      notes: input.notes ? sanitizeText(input.notes, 500) : undefined,
    });
    if (input.status === "Delivered" && order.paymentMethod === "COD") {
      order.paymentStatus = "Paid";
    }
    if (input.status === "Cancelled" && prev !== "Cancelled") {
      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.productId },
          { $inc: { stock: item.quantity, soldCount: -item.quantity } }
        );
      }
    }
    changes.push(`status ${prev} -> ${input.status}`);
  }

  if (
    input.courierName !== undefined ||
    input.trackingNumber !== undefined ||
    input.trackingUrl !== undefined
  ) {
    order.shipment = {
      courierName:
        input.courierName !== undefined
          ? sanitizeText(input.courierName, 100)
          : order.shipment?.courierName,
      trackingNumber:
        input.trackingNumber !== undefined
          ? sanitizeText(input.trackingNumber, 100)
          : order.shipment?.trackingNumber,
      trackingUrl:
        input.trackingUrl !== undefined
          ? input.trackingUrl
          : order.shipment?.trackingUrl,
      shippedAt:
        order.shipment?.shippedAt ||
        (input.trackingNumber ? new Date() : undefined),
    };
    changes.push("updated shipment tracking");
  }

  if (
    input.refundStatus !== undefined ||
    input.refundReference !== undefined ||
    input.refundAmount !== undefined
  ) {
    const refundStatus = input.refundStatus ?? order.refund?.status ?? "None";
    order.refund = {
      status: refundStatus,
      reference:
        input.refundReference !== undefined
          ? sanitizeText(input.refundReference, 120)
          : order.refund?.reference,
      amount:
        input.refundAmount !== undefined
          ? input.refundAmount
          : order.refund?.amount,
      refundedAt:
        refundStatus === "Completed"
          ? order.refund?.refundedAt || new Date()
          : order.refund?.refundedAt,
    };
    if (refundStatus === "Completed") {
      order.paymentStatus = "Refunded";
    }
    changes.push(`updated refund (${refundStatus})`);
  }

  if (input.internalNote) {
    order.internalNotes.push({
      note: sanitizeText(input.internalNote, 1000),
      author: admin.email,
      createdAt: new Date(),
    });
    changes.push("added internal note");
  }

  await order.save();

  await logAdminActivity({
    admin,
    action: "ORDER_UPDATED",
    entityType: "Order",
    entityId: order.orderNumber,
    summary: `Updated order ${order.orderNumber}: ${changes.join(", ") || "metadata"}`,
    ipAddress,
  });

  return getAdminOrderById(String(order._id));
}

export interface AdminCustomerSummary {
  customerKey: string;
  fullName: string;
  phone: string;
  city: string;
  state: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: string;
  recentOrders: Array<{
    orderNumber: string;
    totalAmount: number;
    status: string;
    createdAt: string;
  }>;
}

export async function listAdminCustomers(
  page = 1,
  limit = 20
): Promise<AdminCustomerSummary[]> {
  await connectDB();
  const skip = (Math.max(1, page) - 1) * limit;

  const customers = await Order.aggregate([
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: "$shippingAddress.phoneHash",
        fullName: { $first: "$shippingAddress.fullName" },
        phone: { $first: "$shippingAddress.phone" },
        city: { $first: "$shippingAddress.city" },
        state: { $first: "$shippingAddress.state" },
        totalOrders: { $sum: 1 },
        totalSpent: {
          $sum: {
            $cond: [
              { $in: ["$status", ["Cancelled", "Refunded"]] },
              0,
              "$totalAmount",
            ],
          },
        },
        lastOrderAt: { $first: "$createdAt" },
        recentOrders: {
          $push: {
            orderNumber: "$orderNumber",
            totalAmount: "$totalAmount",
            status: "$status",
            createdAt: "$createdAt",
          },
        },
      },
    },
    { $sort: { lastOrderAt: -1 } },
    { $skip: skip },
    { $limit: limit },
  ]);

  return customers.map((c) => ({
    customerKey: String(c._id),
    fullName: String(c.fullName),
    phone: String(c.phone),
    city: String(c.city),
    state: String(c.state),
    totalOrders: Number(c.totalOrders),
    totalSpent: Number(c.totalSpent),
    lastOrderAt: new Date(c.lastOrderAt).toISOString(),
    recentOrders: (c.recentOrders || []).slice(0, 10).map((o: Record<string, unknown>) => ({
      orderNumber: String(o.orderNumber),
      totalAmount: Number(o.totalAmount),
      status: String(o.status),
      createdAt: new Date(o.createdAt as string).toISOString(),
    })),
  }));
}

export async function listAdminActivities(limit = 50) {
  await connectDB();
  const docs = await AdminActivity.find({})
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return docs.map((d) => ({
    _id: String(d._id),
    adminEmail: d.adminEmail,
    action: d.action,
    entityType: d.entityType,
    entityId: d.entityId,
    summary: d.summary,
    ipAddress: d.ipAddress,
    createdAt: new Date(d.createdAt).toISOString(),
  }));
}
