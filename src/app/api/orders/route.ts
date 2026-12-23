import { NextResponse } from "next/server";
import { getValidGuestSession } from "@/lib/auth/guest-session";
import { getGuestOrders } from "@/lib/services/orders";

export async function GET() {
  try {
    const session = await getValidGuestSession();
    if (!session) {
      return NextResponse.json({ orders: [], hasSession: false });
    }

    const orders = await getGuestOrders(session.guestId);
    return NextResponse.json({ orders, hasSession: true });
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return NextResponse.json(
      { error: "Failed to load orders" },
      { status: 500 }
    );
  }
}
