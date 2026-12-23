import { NextResponse } from "next/server";
import { AdminAuthError, requireAdmin } from "@/lib/auth/admin-auth";
import { listAdminCustomers } from "@/lib/services/admin";

export async function GET(request: Request) {
  try {
    await requireAdmin(["super_admin", "admin"]);
    const { searchParams } = new URL(request.url);
    const page = Number(searchParams.get("page") ?? "1") || 1;
    const customers = await listAdminCustomers(page, 25);
    return NextResponse.json({ customers });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/admin/customers error:", err);
    return NextResponse.json(
      { error: "Failed to load customers" },
      { status: 500 }
    );
  }
}
