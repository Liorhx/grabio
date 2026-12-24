import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

// In-memory cookie jar to simulate browser HttpOnly cookie behavior across requests
const cookieJar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      if (!value) cookieJar.delete(name);
      else cookieJar.set(name, value);
    },
  }),
}));

import { resetDBCacheForTests } from "@/lib/db/connect";
import {
  ensureGuestSession,
  getValidGuestSession,
  GUEST_COOKIE_NAME,
} from "@/lib/auth/guest-session";
import {
  authenticateAdmin,
  hashPassword,
  logAdminActivity,
  type AdminSession,
} from "@/lib/auth/admin-auth";
import {
  addToGuestCart,
  buildCartSummary,
  CartError,
  updateGuestCartItem,
} from "@/lib/services/cart";
import { CheckoutError, placeGuestOrder } from "@/lib/services/checkout";
import {
  getAuthorizedOrder,
  getGuestOrders,
  OrderServiceError,
  requestOrderCancellation,
  requestOrderRecoveryChallenge,
  trackOrderByPhone,
  verifyOrderRecoveryChallenge,
} from "@/lib/services/orders";
import {
  getPublishedProductBySlug,
  queryPublishedProducts,
} from "@/lib/services/catalog";
import {
  archiveOrDeleteProduct,
  createAdminCategory,
  createAdminProduct,
  getDashboardMetrics,
  updateAdminOrder,
  updateAdminProduct,
} from "@/lib/services/admin";
import {
  deleteGuestAddress,
  getGuestAddresses,
  saveGuestAddress,
} from "@/lib/services/addresses";
import { detectImageMimeFromBytes } from "@/lib/security/image-upload";
import { sanitizeObject } from "@/lib/security/sanitize";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  generateOrderInvoicePdf,
  isInvoiceAvailable,
} from "@/lib/utils/invoice-pdf";
import { POST as checkoutRoutePost } from "@/app/api/checkout/route";
import { GET as adminOrdersRouteGet } from "@/app/api/admin/orders/route";
import { GET as ordersRouteGet } from "@/app/api/orders/route";
import { GET as mediaRouteGet } from "@/app/api/media/[id]/route";
import { PATCH as adminProductPatchRoute } from "@/app/api/admin/products/[id]/route";
import { ADMIN_COOKIE_NAME, attachAdminCookie } from "@/lib/auth/admin-auth";
import { Media } from "@/models/Media";
import { NextResponse } from "next/server";
import { GuestSession } from "@/models/GuestSession";
import { Product } from "@/models/Product";
import { Category } from "@/models/Category";
import { Order } from "@/models/Order";
import { Cart } from "@/models/Cart";
import { AdminActivity } from "@/models/AdminActivity";
import { Admin } from "@/models/Admin";

let mongod: MongoMemoryServer;

const ADMIN_TEST_PASSWORD = "GrabioStrongPassword!2026";
let adminSession: AdminSession;

describe("GRABIO End-to-End Integration Suite", () => {
  beforeAll(async () => {
    process.env.SESSION_SECRET =
      "test-session-secret-with-at-least-32-characters-12345";
    process.env.ADMIN_EMAIL = "owner@grabio.in";
    process.env.ADMIN_PASSWORD_HASH = await hashPassword(ADMIN_TEST_PASSWORD);
    process.env.ALLOW_DEMO_OTP = "true";

    mongod = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongod.getUri();
    resetDBCacheForTests();
    await mongoose.connect(mongod.getUri());
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
  });

  beforeEach(async () => {
    cookieJar.clear();
    await Promise.all([
      GuestSession.deleteMany({}),
      Category.deleteMany({}),
      Product.deleteMany({}),
      Cart.deleteMany({}),
      Order.deleteMany({}),
      AdminActivity.deleteMany({}),
      Admin.deleteMany({}),
    ]);

    adminSession = {
      adminId: null,
      email: "owner@grabio.in",
      name: "Store Administrator",
      role: "super_admin",
    };
  });

  it("creates, persists, refreshes, and rotates expired guest sessions without deleting orders", async () => {
    // 1. New visitor gets a cryptographically random guest session & hashed token in DB
    const first = await ensureGuestSession("Mozilla/5.0 Test");
    expect(first.isNew).toBe(true);
    expect(first.guestId).toMatch(/^gst_/);

    const dbSession = await GuestSession.findOne({ guestId: first.guestId }).lean();
    expect(dbSession).toBeTruthy();
    expect(dbSession?.tokenHash).not.toBe(first.rawToken); // Must be hashed, never plaintext

    // 2. Simulate browser storing the HttpOnly cookie across page refresh
    cookieJar.set(GUEST_COOKIE_NAME, first.rawToken);
    const second = await ensureGuestSession("Mozilla/5.0 Test");
    expect(second.isNew).toBe(false);
    expect(second.guestId).toBe(first.guestId);

    // 3. Eligible visit (> 1h old) refreshes expiry to ~90 days
    await GuestSession.updateOne(
      { guestId: first.guestId },
      { $set: { lastSeenAt: new Date(Date.now() - 2 * 60 * 60 * 1000) } }
    );
    const refreshed = await ensureGuestSession("Mozilla/5.0 Test");
    expect(refreshed.refreshed).toBe(true);
    expect(refreshed.guestId).toBe(first.guestId);

    // 4. Create an order under this guest session, then expire the session
    const cat = await createAdminCategory(adminSession, {
      name: "Gadgets",
      description: "",
      image: "",
      isActive: true,
      sortOrder: 1,
    });
    const prod = await createAdminProduct(adminSession, {
      name: "Test Powerbank",
      sku: "TST-PB-01",
      description: "High capacity 10000mAh powerbank for daily use.",
      shortDescription: "10000mAh",
      price: 999,
      originalPrice: 1499,
      stock: 5,
      categoryId: String(cat._id),
      images: [{ url: "/images/products/charger.svg", alt: "PB", isPrimary: true }],
      isPublished: true,
      isActive: true,
      isFeatured: true,
      tags: ["powerbank"],
    });

    await addToGuestCart(first.guestId, prod._id, 1);
    const { order } = await placeGuestOrder({
      guestId: first.guestId,
      input: {
        fullName: "Riya Verma",
        phone: "9876543210",
        pincode: "110001",
        state: "Delhi",
        city: "New Delhi",
        houseNumber: "14B",
        street: "Connaught Place",
        landmark: "",
        deliveryInstructions: "",
        paymentMethod: "COD",
        idempotencyKey: "idem-session-expire-1",
      },
    });

    // Expire guest session in DB
    await GuestSession.updateOne(
      { guestId: first.guestId },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );

    expect(await getValidGuestSession()).toBeNull();

    // New visit generates a fresh guest session
    const rotated = await ensureGuestSession("Mozilla/5.0 Test");
    expect(rotated.isNew).toBe(true);
    expect(rotated.guestId).not.toBe(first.guestId);

    // Order must remain permanently in DB even after session expiry
    const persistedOrder = await Order.findOne({ orderNumber: order.orderNumber }).lean();
    expect(persistedOrder).toBeTruthy();
  });

  it("enforces cart persistence, server-side pricing, stock limits, idempotency, and rollback", async () => {
    const cat = await createAdminCategory(adminSession, {
      name: "Audio",
      description: "",
      image: "",
      isActive: true,
      sortOrder: 1,
    });

    const prod = await createAdminProduct(adminSession, {
      name: "Studio Buds",
      sku: "AUD-100",
      description: "Wireless studio earbuds with long battery life.",
      shortDescription: "ANC buds",
      price: 300,
      originalPrice: 500,
      stock: 3,
      categoryId: String(cat._id),
      images: [{ url: "/images/products/earbuds.svg", alt: "Buds", isPrimary: true }],
      isPublished: true,
      isActive: true,
      isFeatured: false,
      tags: ["audio"],
    });

    // Unpublished product must NOT appear in storefront queries
    await createAdminProduct(adminSession, {
      name: "Hidden Draft",
      sku: "DRF-999",
      description: "Draft product not yet published for shoppers.",
      shortDescription: "Draft",
      price: 500,
      stock: 10,
      categoryId: String(cat._id),
      images: [{ url: "/images/products/earbuds.svg", alt: "Draft", isPrimary: true }],
      isPublished: false,
      isActive: true,
      isFeatured: false,
      tags: [],
    });

    const catalog = await queryPublishedProducts({});
    expect(catalog.products.map((p) => p.sku)).toEqual(["AUD-100"]);
    expect(await getPublishedProductBySlug("hidden-draft")).toBeNull();

    const session = await ensureGuestSession();

    // Stock validation in cart
    await expect(addToGuestCart(session.guestId, prod._id, 4)).rejects.toThrow(
      CartError
    );

    await addToGuestCart(session.guestId, prod._id, 1);
    let summary = await buildCartSummary(session.guestId);
    expect(summary.subtotal).toBe(300);
    expect(summary.totalSavings).toBe(200);
    expect(summary.shippingFee).toBe(0); // Free delivery on all products
    expect(summary.totalAmount).toBe(300);

    // Update qty to 2 -> subtotal 600, savings 400, free delivery
    summary = await updateGuestCartItem(session.guestId, prod._id, 2);
    expect(summary.subtotal).toBe(600);
    expect(summary.totalSavings).toBe(400);
    expect(summary.shippingFee).toBe(0);
    expect(summary.totalAmount).toBe(600);

    // Checkout with idempotency key
    const checkoutPayload = {
      fullName: "Karan Mehta",
      phone: "9811122233",
      pincode: "400001",
      state: "Maharashtra",
      city: "Mumbai",
      houseNumber: "Flat 12",
      street: "Marine Drive",
      landmark: "Near Seaface",
      deliveryInstructions: "Ring bell",
      paymentMethod: "COD" as const,
      idempotencyKey: "order-click-12345",
    };

    const firstPlace = await placeGuestOrder({
      guestId: session.guestId,
      input: checkoutPayload,
    });
    expect(firstPlace.isDuplicate).toBe(false);
    expect(firstPlace.order.totalAmount).toBe(600);
    expect(firstPlace.order.paymentMethod).toBe("COD");

    // Cart cleared after successful order creation
    const postCart = await buildCartSummary(session.guestId);
    expect(postCart.items).toHaveLength(0);

    // Stock decremented from 3 to 1
    const updatedProd = await Product.findById(prod._id).lean();
    expect(updatedProd?.stock).toBe(1);

    // Duplicate submission with same idempotencyKey returns existing order without double-charging/double-decrementing
    const duplicatePlace = await placeGuestOrder({
      guestId: session.guestId,
      input: checkoutPayload,
    });
    expect(duplicatePlace.isDuplicate).toBe(true);
    expect(duplicatePlace.order.orderNumber).toBe(firstPlace.order.orderNumber);
    expect((await Product.findById(prod._id).lean())?.stock).toBe(1);

    // Another customer tries to buy 2 units when only 1 remains -> fails cleanly
    const otherGuest = await ensureGuestSession();
    await addToGuestCart(otherGuest.guestId, prod._id, 1);
    await Product.updateOne({ _id: prod._id }, { $set: { stock: 0 } });
    await expect(
      placeGuestOrder({
        guestId: otherGuest.guestId,
        input: { ...checkoutPayload, idempotencyKey: "other-guest-key-1" },
      })
    ).rejects.toThrow(CheckoutError);
    // Cart must NOT be cleared when checkout fails!
    expect((await buildCartSummary(otherGuest.guestId)).items).toHaveLength(1);
  });

  it("blocks unauthorized order access and enables OTP-verified order recovery", async () => {
    const cat = await createAdminCategory(adminSession, {
      name: "Home",
      description: "",
      image: "",
      isActive: true,
      sortOrder: 1,
    });
    const prod = await createAdminProduct(adminSession, {
      name: "Desk Lamp",
      sku: "HOM-201",
      description: "Warm adjustable desk lamp for reading.",
      shortDescription: "LED lamp",
      price: 799,
      stock: 10,
      categoryId: String(cat._id),
      images: [{ url: "/images/products/lamp.svg", alt: "Lamp", isPrimary: true }],
      isPublished: true,
      isActive: true,
      isFeatured: false,
      tags: [],
    });

    const ownerSession = await ensureGuestSession();
    await addToGuestCart(ownerSession.guestId, prod._id, 1);
    const { order } = await placeGuestOrder({
      guestId: ownerSession.guestId,
      input: {
        fullName: "Sneha Nair",
        phone: "9845098450",
        pincode: "560001",
        state: "Karnataka",
        city: "Bengaluru",
        houseNumber: "88",
        street: "MG Road",
        landmark: "",
        deliveryInstructions: "",
        paymentMethod: "COD",
        idempotencyKey: "sneha-order-1",
      },
    });

    // Owner session sees order and auto-saved address
    const ownerOrders = await getGuestOrders(ownerSession.guestId);
    expect(ownerOrders).toHaveLength(1);
    const savedAddrs = await getGuestAddresses(ownerSession.guestId);
    expect(savedAddrs).toHaveLength(1);
    expect(savedAddrs[0].fullName).toBe("Sneha Nair");

    // Owner can add a second address and remove the first, while another guest cannot see them
    const { addresses: afterAdd } = await saveGuestAddress(ownerSession.guestId, {
      fullName: "Sneha Work",
      phone: "9845098450",
      pincode: "560002",
      state: "Karnataka",
      city: "Bengaluru",
      houseNumber: "Tech Park 2",
      street: "Outer Ring Road",
      landmark: "",
      deliveryInstructions: "",
    });
    expect(afterAdd).toHaveLength(2);
    const afterDelete = await deleteGuestAddress(
      ownerSession.guestId,
      savedAddrs[0].addressId
    );
    expect(afterDelete).toHaveLength(1);

    // Attacker / different guest session cannot view or cancel owner's order or addresses
    const attackerSession = await ensureGuestSession();
    expect(await getGuestAddresses(attackerSession.guestId)).toHaveLength(0);
    const unauthorizedRead = await getAuthorizedOrder({
      orderNumber: order.orderNumber,
      guestId: attackerSession.guestId,
      recoveredOrderNumbers: [],
    });
    expect(unauthorizedRead).toBeNull();

    await expect(
      requestOrderCancellation({
        orderNumber: order.orderNumber,
        guestId: attackerSession.guestId,
        recoveredOrderNumbers: [],
        reason: "Trying unauthorized cancel",
      })
    ).rejects.toThrow(OrderServiceError);

    // Wrong phone number does not issue recovery OTP
    const wrongReq = await requestOrderRecoveryChallenge({
      orderNumber: order.orderNumber,
      phone: "9999988888",
    });
    expect(wrongReq.issued).toBe(false);

    // Valid phone issues 6-digit OTP; wrong OTP fails; right OTP unlocks order
    const validReq = await requestOrderRecoveryChallenge({
      orderNumber: order.orderNumber,
      phone: "9845098450",
    });
    expect(validReq.issued).toBe(true);
    expect(validReq.demoOtp).toMatch(/^\d{6}$/);

    await expect(
      verifyOrderRecoveryChallenge({
        orderNumber: order.orderNumber,
        phone: "9845098450",
        otp: "000000",
      })
    ).rejects.toThrow(OrderServiceError);

    const recoveredOrder = await verifyOrderRecoveryChallenge({
      orderNumber: order.orderNumber,
      phone: "9845098450",
      otp: validReq.demoOtp!,
    });
    expect(recoveredOrder.orderNumber).toBe(order.orderNumber);
    expect(recoveredOrder.shippingAddress.fullName).toBe("Sneha Nair");

    // Simple 1-step Track Order: wrong phone fails; matching phone returns order directly
    await expect(
      trackOrderByPhone({
        orderNumber: order.orderNumber,
        phone: "9999988888",
      })
    ).rejects.toThrow(OrderServiceError);

    const tracked = await trackOrderByPhone({
      orderNumber: order.orderNumber,
      phone: "9845098450",
    });
    expect(tracked.orderNumber).toBe(order.orderNumber);
    expect(tracked.shippingAddress.fullName).toBe("Sneha Nair");
  });

  it("handles admin auth, product CRUD, order status workflow, cancellation approval, and audit logs", async () => {
    // Admin authentication
    expect(await authenticateAdmin("owner@grabio.in", "wrong-password")).toBeNull();
    const authed = await authenticateAdmin("owner@grabio.in", ADMIN_TEST_PASSWORD);
    expect(authed?.email).toBe("owner@grabio.in");

    // Verify base64-encoded bcrypt hash also authenticates cleanly
    const origHash = process.env.ADMIN_PASSWORD_HASH!;
    process.env.ADMIN_PASSWORD_HASH_B64 = Buffer.from(origHash, "utf8").toString("base64");
    delete process.env.ADMIN_PASSWORD_HASH;
    const authedB64 = await authenticateAdmin("owner@grabio.in", ADMIN_TEST_PASSWORD);
    expect(authedB64?.email).toBe("owner@grabio.in");
    process.env.ADMIN_PASSWORD_HASH = origHash;
    delete process.env.ADMIN_PASSWORD_HASH_B64;

    await logAdminActivity({
      admin: authed!,
      action: "ADMIN_LOGIN",
      entityType: "Auth",
      summary: "Admin signed in",
    });

    const cat = await createAdminCategory(authed!, {
      name: "Kitchen",
      description: "",
      image: "",
      isActive: true,
      sortOrder: 1,
    });

    const prod = await createAdminProduct(authed!, {
      name: "Steel Kettle",
      sku: "KIT-500",
      description: "1.5L rapid boil electric kettle.",
      shortDescription: "1.5L kettle",
      price: 999,
      originalPrice: 1499,
      stock: 5,
      categoryId: String(cat._id),
      images: [{ url: "/images/products/kettle.svg", alt: "Kettle", isPrimary: true }],
      isPublished: true,
      isActive: true,
      isFeatured: true,
      tags: ["kitchen"],
    });

    const updatedProd = await updateAdminProduct(authed!, prod._id, {
      price: 899,
    });
    expect(updatedProd.price).toBe(899);
    expect(updatedProd.discountPercent).toBe(40);

    // Place order as guest
    const guest = await ensureGuestSession();
    await addToGuestCart(guest.guestId, prod._id, 2);
    const { order } = await placeGuestOrder({
      guestId: guest.guestId,
      input: {
        fullName: "Vikram Joshi",
        phone: "9820098200",
        pincode: "411001",
        state: "Maharashtra",
        city: "Pune",
        houseNumber: "101",
        street: "FC Road",
        landmark: "",
        deliveryInstructions: "",
        paymentMethod: "COD",
        idempotencyKey: "vikram-1",
      },
    });
    expect((await Product.findById(prod._id).lean())?.stock).toBe(3);

    // Customer requests cancellation
    const reqCancel = await requestOrderCancellation({
      orderNumber: order.orderNumber,
      guestId: guest.guestId,
      reason: "Changed my mind",
    });
    expect(reqCancel.status).toBe("Cancellation Requested");

    // Admin updates tracking and then approves cancellation -> stock restored to 5!
    const approved = await updateAdminOrder(authed!, order._id, {
      cancellationAction: "approve",
      cancellationAdminNotes: "Approved before dispatch",
      internalNote: "Customer called support",
    });
    expect(approved?.status).toBe("Cancelled");
    expect(approved?.statusHistory.length).toBeGreaterThanOrEqual(3);
    expect((await Product.findById(prod._id).lean())?.stock).toBe(5);

    // Archiving a product that has orders preserves order integrity
    const archiveRes = await archiveOrDeleteProduct(authed!, prod._id, true);
    expect(archiveRes.archived).toBe(true);
    expect(archiveRes.deleted).toBe(false);

    const dashboard = await getDashboardMetrics();
    expect(dashboard.metrics.totalOrders).toBe(1);
    expect(dashboard.metrics.cancelledOrders).toBe(1);
    expect(await AdminActivity.countDocuments({})).toBeGreaterThanOrEqual(4);
  });

  it("validates image magic bytes and strips NoSQL injection operators", () => {
    // Reject spoofed SVG/script bytes
    const svgBuf = Buffer.from("<svg><script>alert(1)</script></svg>");
    expect(detectImageMimeFromBytes(svgBuf)).toBeNull();

    // Accept genuine PNG header
    const pngBuf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    expect(detectImageMimeFromBytes(pngBuf)).toBe("image/png");

    // Strip $ operator and dotted keys
    const sanitized = sanitizeObject({
      email: "user@example.com",
      $where: "1==1",
      nested: { $ne: null, "a.b": "bad", safe: "ok" },
    });
    expect(sanitized).toEqual({
      email: "user@example.com",
      nested: { safe: "ok" },
    });
  });

  it("enforces route-level CSRF origin checks, Zod Indian mobile/PIN validation, and admin 401 guards", async () => {
    // Cross-site CSRF check blocks mismatched origin
    const evilReq = new Request("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://evil.example",
        "sec-fetch-site": "cross-site",
        "content-type": "application/json",
      },
      body: JSON.stringify({}),
    });
    expect(assertSameOrigin(evilReq)).toBe(false);
    const csrfRes = await checkoutRoutePost(evilReq);
    expect(csrfRes.status).toBe(403);

    // Invalid Indian phone/PIN rejected by Zod on /api/checkout
    const badCheckoutReq = new Request("http://localhost:3000/api/checkout", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        fullName: "Test User",
        phone: "12345",
        pincode: "000111",
        state: "Delhi",
        city: "Delhi",
        houseNumber: "1",
        street: "Main St",
        paymentMethod: "COD",
      }),
    });
    const badRes = await checkoutRoutePost(badCheckoutReq);
    expect(badRes.status).toBe(400);

    // Unauthenticated /api/admin/orders returns 401
    const adminRes = await adminOrdersRouteGet(
      new Request("http://localhost:3000/api/admin/orders")
    );
    expect(adminRes.status).toBe(401);

    // Unauthenticated guest /api/orders returns empty list without exposing any orders
    const ordersRes = await ordersRouteGet();
    expect(ordersRes.status).toBe(200);
    const ordersBody = (await ordersRes.json()) as {
      orders: unknown[];
      hasSession: boolean;
    };
    expect(ordersBody.hasSession).toBe(false);
    expect(ordersBody.orders).toEqual([]);

    // Invoice eligibility and PDF generation
    expect(isInvoiceAvailable("Pending")).toBe(false);
    expect(isInvoiceAvailable("Cancelled")).toBe(false);
    expect(isInvoiceAvailable("Confirmed")).toBe(true);
    expect(isInvoiceAvailable("Delivered")).toBe(true);

    const pdf = generateOrderInvoicePdf({
      _id: "ord_1",
      orderNumber: "GRB-20261224-123456",
      items: [
        {
          productId: "prod_1",
          name: "3-Tier Wooden Shelf Floor Lamp",
          sku: "GRB-LMP-001",
          image: "/images/products/wooden-shelf-lamp-1.jpg",
          unitPrice: 1387,
          originalPrice: 1899,
          quantity: 1,
          lineTotal: 1387,
        },
      ],
      subtotal: 1387,
      totalSavings: 512,
      shippingFee: 0,
      totalAmount: 1387,
      paymentMethod: "COD",
      paymentStatus: "Pending",
      status: "Confirmed",
      statusHistory: [],
      shippingAddress: {
        fullName: "Rahul Yadav",
        phone: "9044914653",
        pincode: "226020",
        state: "Uttar Pradesh",
        city: "Lucknow",
        houseNumber: "Keshav Nagar",
        street: "2 Aana Market",
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    const pdfStr = pdf.toString("utf8");
    expect(pdfStr.startsWith("%PDF-1.4")).toBe(true);
    expect(pdfStr).toContain("GRB-20261224-123456");
    expect(pdfStr.trim().endsWith("%%EOF")).toBe(true);

    // Media GET returns full non-empty binary payload (regression check for .lean() BSON.Binary)
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const mediaDoc = await Media.create({
      filename: "test.png",
      mimeType: "image/png",
      size: pngBytes.length,
      data: pngBytes,
      uploadedBy: "owner@grabio.in",
    });
    const mediaRes = await mediaRouteGet(
      new Request(`http://localhost:3000/api/media/${String(mediaDoc._id)}`),
      { params: Promise.resolve({ id: String(mediaDoc._id) }) }
    );
    expect(mediaRes.status).toBe(200);
    const bodyBuf = Buffer.from(await mediaRes.arrayBuffer());
    expect(bodyBuf.length).toBe(pngBytes.length);
    expect(bodyBuf.equals(pngBytes)).toBe(true);

    // Route-level PATCH /api/admin/products/[id] updates product without Zod .partial() error
    const tmpRes = NextResponse.json({ ok: true });
    attachAdminCookie(tmpRes, adminSession);
    const adminCookie = tmpRes.cookies.get(ADMIN_COOKIE_NAME)?.value;
    expect(adminCookie).toBeTruthy();
    cookieJar.set(ADMIN_COOKIE_NAME, adminCookie!);

    const cat = await createAdminCategory(adminSession, {
      name: "Lighting",
      description: "",
      image: "",
      isActive: true,
      sortOrder: 1,
    });
    const createdProd = await createAdminProduct(adminSession, {
      name: "Test Lamp",
      sku: "LMP-PATCH-1",
      description: "Lamp description for route patch test.",
      shortDescription: "Lamp",
      price: 500,
      stock: 9999,
      categoryId: String(cat._id),
      images: [{ url: `/api/media/${String(mediaDoc._id)}`, alt: "Lamp", isPrimary: true }],
      isPublished: true,
      isActive: true,
      isFeatured: false,
      tags: [],
    });

    const patchRes = await adminProductPatchRoute(
      new Request(`http://localhost:3000/api/admin/products/${createdProd._id}`, {
        method: "PATCH",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          name: "Updated Lamp",
          price: 450,
          originalPrice: 700,
          images: [{ url: `/api/media/${String(mediaDoc._id)}`, alt: "Updated", isPrimary: true }],
        }),
      }),
      { params: Promise.resolve({ id: createdProd._id }) }
    );
    expect(patchRes.status).toBe(200);
    const patchBody = (await patchRes.json()) as { product: { name: string; price: number } };
    expect(patchBody.product.name).toBe("Updated Lamp");
    expect(patchBody.product.price).toBe(450);
  });
});
