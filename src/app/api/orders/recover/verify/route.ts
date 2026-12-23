import { NextResponse } from "next/server";
import {
  attachRecoveryCookie,
  getRecoveredOrderNumbers,
} from "@/lib/auth/guest-session";
import {
  OrderServiceError,
  verifyOrderRecoveryChallenge,
} from "@/lib/services/orders";
import { assertSameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { sanitizeObject } from "@/lib/security/sanitize";
import { orderRecoveryVerifySchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`recover-verify:${ip}`, 12, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many verification attempts. Please wait a few minutes." },
      { status: 429 }
    );
  }

  try {
    const rawBody = sanitizeObject(await request.json());
    const parsed = orderRecoveryVerifySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid verification details" },
        { status: 400 }
      );
    }

    const order = await verifyOrderRecoveryChallenge({
      orderNumber: parsed.data.orderNumber,
      phone: parsed.data.phone,
      otp: parsed.data.otp,
    });

    const existingRecovered = await getRecoveredOrderNumbers();
    const response = NextResponse.json({ order });
    attachRecoveryCookie(response, [...existingRecovered, order.orderNumber]);

    return response;
  } catch (err) {
    if (err instanceof OrderServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/orders/recover/verify error:", err);
    return NextResponse.json(
      { error: "Verification failed" },
      { status: 500 }
    );
  }
}
