import { NextResponse } from "next/server";
import {
  attachGuestCookie,
  ensureGuestSession,
} from "@/lib/auth/guest-session";
import { CheckoutError, placeGuestOrder } from "@/lib/services/checkout";
import { revalidateCatalogCache } from "@/lib/cache/revalidate-catalog";
import { assertSameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { sanitizeObject } from "@/lib/security/sanitize";
import { checkoutSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`checkout:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many checkout attempts. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  try {
    const rawBody = sanitizeObject(await request.json());
    const parsed = checkoutSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Please check your delivery details",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const session = await ensureGuestSession(request.headers.get("user-agent"));
    const result = await placeGuestOrder({
      guestId: session.guestId,
      input: parsed.data,
    });

    if (!result.isDuplicate) {
      revalidateCatalogCache();
    }

    const response = NextResponse.json(
      {
        order: result.order,
        isDuplicate: result.isDuplicate,
      },
      { status: result.isDuplicate ? 200 : 201 }
    );

    if (session.isNew || session.refreshed) {
      attachGuestCookie(response, session.rawToken);
    }

    return response;
  } catch (err) {
    if (err instanceof CheckoutError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/checkout error:", err);
    return NextResponse.json(
      { error: "Unable to place order. Please try again." },
      { status: 500 }
    );
  }
}
