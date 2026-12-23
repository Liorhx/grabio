import { NextResponse } from "next/server";
import { AdminAuthError, requireAdmin } from "@/lib/auth/admin-auth";
import { listAdminActivities } from "@/lib/services/admin";

export async function GET() {
  try {
    await requireAdmin();
    const activities = await listAdminActivities(60);
    return NextResponse.json({ activities });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/admin/activity error:", err);
    return NextResponse.json(
      { error: "Failed to load activity log" },
      { status: 500 }
    );
  }
}
