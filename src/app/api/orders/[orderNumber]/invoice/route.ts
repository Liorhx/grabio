import { NextResponse } from "next/server";
import {
  getRecoveredOrderNumbers,
  getValidGuestSession,
} from "@/lib/auth/guest-session";
import { getAuthorizedOrder } from "@/lib/services/orders";
import {
  generateOrderInvoicePdf,
  isInvoiceAvailable,
} from "@/lib/utils/invoice-pdf";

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

    if (!isInvoiceAvailable(order.status)) {
      return NextResponse.json(
        { error: "Invoice will be available when order is confirmed." },
        { status: 409 }
      );
    }

    const pdfBuffer = generateOrderInvoicePdf(order);
    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="GRABIO-Invoice-${order.orderNumber}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/orders/[orderNumber]/invoice error:", err);
    return NextResponse.json(
      { error: "Failed to generate invoice" },
      { status: 500 }
    );
  }
}
