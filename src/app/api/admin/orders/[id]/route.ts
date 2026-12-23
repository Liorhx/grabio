import { NextResponse } from "next/server";
import { AdminAuthError, requireAdmin } from "@/lib/auth/admin-auth";
import {
  AdminServiceError,
  getAdminOrderById,
  updateAdminOrder,
} from "@/lib/services/admin";
import { revalidateCatalogCache } from "@/lib/cache/revalidate-catalog";
import { assertSameOrigin } from "@/lib/security/csrf";
import { getClientIp } from "@/lib/security/rate-limit";
import { sanitizeObject } from "@/lib/security/sanitize";
import { adminOrderUpdateSchema } from "@/lib/validation/schemas";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const order = await getAdminOrderById(id);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/admin/orders/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load order" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const rawBody = sanitizeObject(await request.json());
    const parsed = adminOrderUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order update" },
        { status: 400 }
      );
    }

    const order = await updateAdminOrder(
      admin,
      id,
      parsed.data,
      getClientIp(request)
    );
    revalidateCatalogCache();
    return NextResponse.json({ order });
  } catch (err) {
    if (err instanceof AdminAuthError || err instanceof AdminServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("PATCH /api/admin/orders/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 }
    );
  }
}
