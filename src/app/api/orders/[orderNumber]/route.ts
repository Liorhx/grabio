import { NextResponse } from "next/server";
import {
  getRecoveredOrderNumbers,
  getValidGuestSession,
} from "@/lib/auth/guest-session";
import { getAuthorizedOrder } from "@/lib/services/orders";

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const { orderNumber } = await context.params;
    const [session, recoveredOrderNumbers] = await Promise.all([
      getValidGuestSession(),
      getRecoveredOrderNumbers(),
    ]);

    const order = await getAuthorizedOrder({
      orderNumber,
      guestId: session?.guestId ?? null,
      recoveredOrderNumbers,
    });

    if (!order) {
      return NextResponse.json(
        { error: "Order not found or unauthorized" },
        { status: 404 }
      );
    }

    return NextResponse.json({ order });
  } catch (err) {
    console.error("GET /api/orders/[orderNumber] error:", err);
    return NextResponse.json(
      { error: "Failed to load order" },
      { status: 500 }
    );
  }
}
