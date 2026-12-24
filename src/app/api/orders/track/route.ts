import { NextResponse } from "next/server";
import {
  attachRecoveryCookie,
  getRecoveredOrderNumbers,
} from "@/lib/auth/guest-session";
import {
  OrderServiceError,
  trackOrderByPhone,
} from "@/lib/services/orders";
import { assertSameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { sanitizeObject } from "@/lib/security/sanitize";
import { orderRecoveryRequestSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`track-order:${ip}`, 15, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a few minutes." },
      { status: 429 }
    );
  }

  try {
    const rawBody = sanitizeObject(await request.json());
    const parsed = orderRecoveryRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Enter valid order number and mobile number" },
        { status: 400 }
      );
    }

    const order = await trackOrderByPhone({
      orderNumber: parsed.data.orderNumber,
      phone: parsed.data.phone,
    });

    const existingRecovered = await getRecoveredOrderNumbers();
    const response = NextResponse.json({ order });
    attachRecoveryCookie(response, [...existingRecovered, order.orderNumber]);

    return response;
  } catch (err) {
    if (err instanceof OrderServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/orders/track error:", err);
    return NextResponse.json(
      { error: "Unable to track order right now" },
      { status: 500 }
    );
  }
}
