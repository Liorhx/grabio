import { NextResponse } from "next/server";
import { requestOrderRecoveryChallenge } from "@/lib/services/orders";
import { assertSameOrigin } from "@/lib/security/csrf";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { sanitizeObject } from "@/lib/security/sanitize";
import { orderRecoveryRequestSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`recover-req:${ip}`, 8, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many recovery requests. Please wait a few minutes." },
      { status: 429 }
    );
  }

  try {
    const rawBody = sanitizeObject(await request.json());
    const parsed = orderRecoveryRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order number or phone" },
        { status: 400 }
      );
    }

    const result = await requestOrderRecoveryChallenge({
      orderNumber: parsed.data.orderNumber,
      phone: parsed.data.phone,
    });

    // Always return a neutral message to prevent order/phone enumeration.
    return NextResponse.json({
      ok: true,
      message:
        "If an order matches these details, a 6-digit verification code has been sent to the registered mobile number.",
      ...(result.demoOtp ? { demoOtp: result.demoOtp } : {}),
    });
  } catch (err) {
    console.error("POST /api/orders/recover/request error:", err);
    return NextResponse.json(
      { error: "Unable to process recovery request" },
      { status: 500 }
    );
  }
}
