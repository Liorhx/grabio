import { NextResponse } from "next/server";
import { AdminAuthError, requireAdmin } from "@/lib/auth/admin-auth";
import { getDashboardMetrics } from "@/lib/services/admin";

export async function GET() {
  try {
    await requireAdmin();
    const data = await getDashboardMetrics();
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/admin/dashboard error:", err);
    return NextResponse.json(
      { error: "Failed to load dashboard metrics" },
      { status: 500 }
    );
  }
}
