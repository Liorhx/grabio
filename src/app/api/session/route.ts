import { NextResponse } from "next/server";
import {
  attachGuestCookie,
  ensureGuestSession,
} from "@/lib/auth/guest-session";
import { assertSameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

async function handleSession(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`session:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly." },
      { status: 429 }
    );
  }

  const session = await ensureGuestSession(request.headers.get("user-agent"));
  const response = NextResponse.json({
    active: true,
    isNew: session.isNew,
    expiresAt: session.expiresAt.toISOString(),
  });

  if (session.isNew || session.refreshed) {
    attachGuestCookie(response, session.rawToken);
  }

  return response;
}

export async function GET(request: Request) {
  try {
    return await handleSession(request);
  } catch (err) {
    console.error("GET /api/session error:", err);
    return NextResponse.json(
      { error: "Unable to initialize session" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  try {
    return await handleSession(request);
  } catch (err) {
    console.error("POST /api/session error:", err);
    return NextResponse.json(
      { error: "Unable to initialize session" },
      { status: 500 }
    );
  }
}
