import { NextResponse } from "next/server";
import {
  AdminAuthError,
  attachAdminCookie,
  authenticateAdmin,
  logAdminActivity,
} from "@/lib/auth/admin-auth";
import { assertSameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { sanitizeObject } from "@/lib/security/sanitize";
import { adminLoginSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`admin-login:${ip}`, 10, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait 10 minutes." },
      { status: 429 }
    );
  }

  try {
    const rawBody = sanitizeObject(await request.json());
    const parsed = adminLoginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const session = await authenticateAdmin(
      parsed.data.email,
      parsed.data.password
    );
    if (!session) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    await logAdminActivity({
      admin: session,
      action: "ADMIN_LOGIN",
      entityType: "Auth",
      summary: `Admin ${session.email} signed in`,
      ipAddress: ip,
    });

    const response = NextResponse.json({
      admin: {
        email: session.email,
        name: session.name,
        role: session.role,
      },
    });
    attachAdminCookie(response, session);
    return response;
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/admin/login error:", err);
    return NextResponse.json(
      { error: "Authentication failed" },
      { status: 500 }
    );
  }
}
