import { NextResponse } from "next/server";
import { AdminAuthError, requireAdmin } from "@/lib/auth/admin-auth";
import {
  AdminServiceError,
  archiveOrDeleteProduct,
  updateAdminProduct,
} from "@/lib/services/admin";
import { revalidateCatalogCache } from "@/lib/cache/revalidate-catalog";
import { assertSameOrigin } from "@/lib/security/csrf";
import { getClientIp } from "@/lib/security/rate-limit";
import { sanitizeObject } from "@/lib/security/sanitize";
import { productInputSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  try {
    const admin = await requireAdmin(["super_admin", "admin"]);
    const { id } = await context.params;
    const rawBody = sanitizeObject(await request.json());
    const parsed = productInputSchema.partial().safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product update" },
        { status: 400 }
      );
    }

    const product = await updateAdminProduct(
      admin,
      id,
      parsed.data,
      getClientIp(request)
    );
    revalidateCatalogCache(product.slug);
    return NextResponse.json({ product });
  } catch (err) {
    if (err instanceof AdminAuthError || err instanceof AdminServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("PATCH /api/admin/products/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update product" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  try {
    const admin = await requireAdmin(["super_admin", "admin"]);
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const hardDelete = searchParams.get("hard") === "true";

    const result = await archiveOrDeleteProduct(
      admin,
      id,
      hardDelete,
      getClientIp(request)
    );
    revalidateCatalogCache();
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AdminAuthError || err instanceof AdminServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("DELETE /api/admin/products/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete or archive product" },
      { status: 500 }
    );
  }
}
