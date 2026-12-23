import { NextResponse } from "next/server";
import {
  attachGuestCookie,
  ensureGuestSession,
  getValidGuestSession,
} from "@/lib/auth/guest-session";
import {
  deleteGuestAddress,
  getGuestAddresses,
  saveGuestAddress,
} from "@/lib/services/addresses";
import { assertSameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { sanitizeObject } from "@/lib/security/sanitize";
import { addressInputSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const session = await getValidGuestSession();
    if (!session) {
      return NextResponse.json({ addresses: [] });
    }

    const addresses = await getGuestAddresses(session.guestId);
    return NextResponse.json({ addresses });
  } catch (err) {
    console.error("GET /api/addresses error:", err);
    return NextResponse.json(
      { error: "Failed to load saved addresses" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`addresses:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment." },
      { status: 429 }
    );
  }

  try {
    const rawBody = sanitizeObject(await request.json());
    const parsed = addressInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid address details" },
        { status: 400 }
      );
    }

    const session = await ensureGuestSession(request.headers.get("user-agent"));
    const result = await saveGuestAddress(session.guestId, parsed.data);

    const response = NextResponse.json(result, { status: 201 });
    if (session.isNew || session.refreshed) {
      attachGuestCookie(response, session.rawToken);
    }
    return response;
  } catch (err) {
    console.error("POST /api/addresses error:", err);
    return NextResponse.json(
      { error: "Failed to save address" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  try {
    const session = await getValidGuestSession();
    if (!session) {
      return NextResponse.json({ addresses: [] });
    }

    const { searchParams } = new URL(request.url);
    const addressId = searchParams.get("addressId")?.trim();
    if (!addressId) {
      return NextResponse.json(
        { error: "Address ID is required" },
        { status: 400 }
      );
    }

    const addresses = await deleteGuestAddress(session.guestId, addressId);
    return NextResponse.json({ addresses });
  } catch (err) {
    console.error("DELETE /api/addresses error:", err);
    return NextResponse.json(
      { error: "Failed to remove address" },
      { status: 500 }
    );
  }
}
