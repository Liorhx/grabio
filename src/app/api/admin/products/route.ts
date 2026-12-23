import { NextResponse } from "next/server";
import { AdminAuthError, requireAdmin } from "@/lib/auth/admin-auth";
import { AdminServiceError, createAdminProduct, listAdminProducts } from "@/lib/services/admin";
import { revalidateCatalogCache } from "@/lib/cache/revalidate-catalog";
import { assertSameOrigin } from "@/lib/security/csrf";
import { getClientIp } from "@/lib/security/rate-limit";
import { sanitizeObject } from "@/lib/security/sanitize";
import { productInputSchema } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("q") ?? undefined;
    const includeArchived = searchParams.get("archived") === "true";
    const page = Number(searchParams.get("page") ?? "1") || 1;

    const result = await listAdminProducts({
      search,
      includeArchived,
      page,
      limit: 20,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/admin/products error:", err);
    return NextResponse.json(
      { error: "Failed to load products" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  try {
    const admin = await requireAdmin(["super_admin", "admin"]);
    const rawBody = sanitizeObject(await request.json());
    const parsed = productInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product payload" },
        { status: 400 }
      );
    }

    const product = await createAdminProduct(
      admin,
      parsed.data,
      getClientIp(request)
    );
    revalidateCatalogCache(product.slug);
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    if (err instanceof AdminAuthError || err instanceof AdminServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/admin/products error:", err);
    return NextResponse.json(
      { error: "Failed to create product" },
      { status: 500 }
    );
  }
}
