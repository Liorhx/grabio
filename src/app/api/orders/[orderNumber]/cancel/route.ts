import { NextResponse } from "next/server";
import {
  getRecoveredOrderNumbers,
  getValidGuestSession,
} from "@/lib/auth/guest-session";
import {
  OrderServiceError,
  requestOrderCancellation,
} from "@/lib/services/orders";
import { assertSameOrigin } from "@/lib/security/csrf";
import { sanitizeObject } from "@/lib/security/sanitize";
import { customerCancelOrderSchema } from "@/lib/validation/schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  try {
    const { orderNumber } = await context.params;
    const rawBody = sanitizeObject(await request.json());
    const parsed = customerCancelOrderSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid cancellation request" },
        { status: 400 }
      );
    }

    const [session, recoveredOrderNumbers] = await Promise.all([
      getValidGuestSession(),
      getRecoveredOrderNumbers(),
    ]);

    const order = await requestOrderCancellation({
      orderNumber,
      guestId: session?.guestId ?? null,
      recoveredOrderNumbers,
      reason: parsed.data.reason,
    });

    return NextResponse.json({ order });
  } catch (err) {
    if (err instanceof OrderServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/orders/[orderNumber]/cancel error:", err);
    return NextResponse.json(
      { error: "Failed to submit cancellation request" },
      { status: 500 }
    );
  }
}
