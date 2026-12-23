import { NextResponse } from "next/server";
import {
  attachGuestCookie,
  ensureGuestSession,
  getValidGuestSession,
} from "@/lib/auth/guest-session";
import {
  addToGuestCart,
  buildCartSummary,
  CartError,
  clearGuestCart,
  updateGuestCartItem,
} from "@/lib/services/cart";
import { assertSameOrigin } from "@/lib/security/csrf";
import { sanitizeObject } from "@/lib/security/sanitize";
import { cartAddSchema, cartUpdateSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const session = await getValidGuestSession();
    if (!session) {
      return NextResponse.json({
        cart: {
          items: [],
          itemCount: 0,
          subtotal: 0,
          totalSavings: 0,
          shippingFee: 0,
          totalAmount: 0,
          freeShippingRemaining: 0,
          hasUnavailableItems: false,
        },
      });
    }

    const cart = await buildCartSummary(session.guestId);
    return NextResponse.json({ cart });
  } catch (err) {
    console.error("GET /api/cart error:", err);
    return NextResponse.json(
      { error: "Failed to load cart" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  try {
    const rawBody = sanitizeObject(await request.json());
    const parsed = cartAddSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid cart payload" },
        { status: 400 }
      );
    }

    const session = await ensureGuestSession(request.headers.get("user-agent"));
    const cart = await addToGuestCart(
      session.guestId,
      parsed.data.productId,
      parsed.data.quantity
    );

    const response = NextResponse.json({ cart });
    if (session.isNew || session.refreshed) {
      attachGuestCookie(response, session.rawToken);
    }
    return response;
  } catch (err) {
    if (err instanceof CartError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/cart error:", err);
    return NextResponse.json(
      { error: "Failed to add product to cart" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  try {
    const rawBody = sanitizeObject(await request.json());
    const parsed = cartUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid cart update" },
        { status: 400 }
      );
    }

    const session = await ensureGuestSession(request.headers.get("user-agent"));
    const cart = await updateGuestCartItem(
      session.guestId,
      parsed.data.productId,
      parsed.data.quantity
    );

    const response = NextResponse.json({ cart });
    if (session.isNew || session.refreshed) {
      attachGuestCookie(response, session.rawToken);
    }
    return response;
  } catch (err) {
    if (err instanceof CartError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("PATCH /api/cart error:", err);
    return NextResponse.json(
      { error: "Failed to update cart" },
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
    if (session) {
      await clearGuestCart(session.guestId);
    }
    return NextResponse.json({
      cart: {
        items: [],
        itemCount: 0,
        subtotal: 0,
        totalSavings: 0,
        shippingFee: 0,
        totalAmount: 0,
        freeShippingRemaining: 0,
        hasUnavailableItems: false,
      },
    });
  } catch (err) {
    console.error("DELETE /api/cart error:", err);
    return NextResponse.json(
      { error: "Failed to clear cart" },
      { status: 500 }
    );
  }
}
