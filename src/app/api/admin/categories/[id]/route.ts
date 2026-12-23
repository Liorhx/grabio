import { NextResponse } from "next/server";
import { AdminAuthError, requireAdmin } from "@/lib/auth/admin-auth";
import { AdminServiceError, updateAdminCategory } from "@/lib/services/admin";
import { revalidateCatalogCache } from "@/lib/cache/revalidate-catalog";
import { assertSameOrigin } from "@/lib/security/csrf";
import { getClientIp } from "@/lib/security/rate-limit";
import { sanitizeObject } from "@/lib/security/sanitize";
import { categoryInputSchema } from "@/lib/validation/schemas";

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
    const parsed = categoryInputSchema.partial().safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category update" },
        { status: 400 }
      );
    }

    const category = await updateAdminCategory(
      admin,
      id,
      parsed.data,
      getClientIp(request)
    );
    revalidateCatalogCache();
    return NextResponse.json({ category });
  } catch (err) {
    if (err instanceof AdminAuthError || err instanceof AdminServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("PATCH /api/admin/categories/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update category" },
      { status: 500 }
    );
  }
}
