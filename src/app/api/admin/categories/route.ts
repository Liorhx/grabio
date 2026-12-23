import { NextResponse } from "next/server";
import { AdminAuthError, requireAdmin } from "@/lib/auth/admin-auth";
import {
  AdminServiceError,
  createAdminCategory,
  listAdminCategories,
} from "@/lib/services/admin";
import { revalidateCatalogCache } from "@/lib/cache/revalidate-catalog";
import { assertSameOrigin } from "@/lib/security/csrf";
import { getClientIp } from "@/lib/security/rate-limit";
import { sanitizeObject } from "@/lib/security/sanitize";
import { categoryInputSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    await requireAdmin();
    const categories = await listAdminCategories();
    return NextResponse.json({ categories });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/admin/categories error:", err);
    return NextResponse.json(
      { error: "Failed to load categories" },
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
    const parsed = categoryInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category payload" },
        { status: 400 }
      );
    }

    const category = await createAdminCategory(
      admin,
      parsed.data,
      getClientIp(request)
    );
    revalidateCatalogCache();
    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    if (err instanceof AdminAuthError || err instanceof AdminServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/admin/categories error:", err);
    return NextResponse.json(
      { error: "Failed to create category" },
      { status: 500 }
    );
  }
}
