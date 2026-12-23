import { NextResponse } from "next/server";
import { clearAdminCookie } from "@/lib/auth/admin-auth";
import { assertSameOrigin } from "@/lib/security/csrf";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const response = NextResponse.json({ ok: true });
  clearAdminCookie(response);
  return response;
}
