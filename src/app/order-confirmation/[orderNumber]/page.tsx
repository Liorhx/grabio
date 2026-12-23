import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  MapPin,
  ShieldAlert,
  Truck,
  Wallet,
} from "lucide-react";
import {
  getRecoveredOrderNumbers,
  getValidGuestSession,
} from "@/lib/auth/guest-session";
import { getAuthorizedOrder } from "@/lib/services/orders";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";
import { OrderStatusBadge } from "@/components/store/OrderStatusBadge";
import { OrderReferenceSaver } from "@/components/store/OrderReferenceSaver";
import { CancelOrderButton } from "@/components/store/CancelOrderButton";
import { CANCELLABLE_BY_CUSTOMER_STATUSES } from "@/types";

export const dynamic = "force-dynamic";

function getProgressStep(status: string): number {
  switch (status) {
    case "Delivered":
      return 4;
    case "Shipped":
    case "Out for Delivery":
      return 3;
    case "Confirmed":
    case "Processing":
    case "Submitted to Supplier":
      return 2;
    default:
      return 1;
  }
}

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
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
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-amber-500" />
        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          Order Verification Needed
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Verify your mobile number to view the details for this order.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href={`/track-order?orderNumber=${encodeURIComponent(orderNumber)}`}
            className="rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Track Order
          </Link>
          <Link
            href="/"
            className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  const totalItems = order.items.reduce((acc, i) => acc + i.quantity, 0);
  const progressStep = getProgressStep(order.status);
  const canCancel = CANCELLABLE_BY_CUSTOMER_STATUSES.includes(order.status);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <OrderReferenceSaver orderNumber={order.orderNumber} />

      <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4">
        <CheckCircle2 className="h-7 w-7 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-base font-bold text-emerald-900">
            Order placed successfully
          </p>
          <p className="text-xs sm:text-sm text-emerald-800">
            Thank you! We&apos;ve received your order and will keep you posted.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Order #{order.orderNumber}
            </h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Placed on {formatDateTimeIN(order.createdAt)} · Cash on Delivery ·{" "}
            {totalItems} {totalItems === 1 ? "item" : "items"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCancel && <CancelOrderButton orderNumber={order.orderNumber} />}
          <Link
            href="/"
            className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Continue Shopping
          </Link>
        </div>
      </div>

      {/* 4-Step Progress Tracker */}
      {order.status !== "Cancelled" && order.status !== "Returned" && (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-5">
          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            {[
              { step: 1, label: "Ordered" },
              { step: 2, label: "Confirmed" },
              { step: 3, label: "In Transit" },
              { step: 4, label: "Delivered" },
            ].map((s) => {
              const active = progressStep >= s.step;
              return (
                <div key={s.step} className="flex flex-col items-center gap-1.5">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 ${
                      active
                        ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-white text-slate-400"
                    }`}
                  >
                    {active ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Truck className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <span
                    className={
                      active
                        ? "font-semibold text-slate-900"
                        : "text-slate-400"
                    }
                  >
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
              <span>Items</span>
              <span className="text-xs font-normal text-slate-500">
                {totalItems} {totalItems === 1 ? "item" : "items"}
              </span>
            </div>

            <ul className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <li
                  key={`${item.productId}-${item.sku}`}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                      <Image
                        src={item.image || "/images/placeholder-product.svg"}
                        alt={item.name}
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {item.name}
                      </p>
                      <span className="mt-1 inline-block rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        Qty {item.quantity}
                      </span>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-slate-900 shrink-0">
                    {formatINR(item.lineTotal)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2.5 text-sm">
            <h2 className="font-semibold text-slate-900 pb-1">Bill summary</h2>
            <div className="flex justify-between text-slate-700">
              <span>Item total</span>
              <span>{formatINR(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>Delivery</span>
              <span className="font-semibold text-emerald-700">FREE</span>
            </div>
            <div className="border-t border-slate-100 pt-2.5 flex justify-between text-base font-bold text-slate-900">
              <span>Total</span>
              <span>{formatINR(order.totalAmount)}</span>
            </div>
          </div>

          {order.totalSavings > 0 && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-slate-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                <strong className="font-bold">
                  {formatINR(order.totalSavings)}
                </strong>{" "}
                saved on this order
              </span>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1.5 text-sm">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2 pb-1">
              <MapPin className="h-4 w-4 text-slate-500" />
              <span>Delivery address</span>
            </h2>
            <p className="font-semibold text-slate-900">
              {order.shippingAddress.fullName}
            </p>
            <p className="text-slate-600">
              {order.shippingAddress.houseNumber}, {order.shippingAddress.street}
              {order.shippingAddress.landmark
                ? `, Near ${order.shippingAddress.landmark}`
                : ""}
            </p>
            <p className="text-slate-600">
              {order.shippingAddress.city}, {order.shippingAddress.state} —{" "}
              {order.shippingAddress.pincode}
            </p>
            <p className="text-slate-500 pt-1">{order.shippingAddress.phone}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-sm">
            <h2 className="font-semibold text-slate-900">Payment</h2>
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600 shrink-0">
                <Wallet className="h-4 w-4" />
              </div>
              <div>
                <p className="font-semibold text-slate-900">
                  Cash on Delivery
                </p>
                <p className="text-xs text-slate-500">
                  Pay when your order arrives
                </p>
              </div>
            </div>
            <div className="border-t border-slate-100 pt-2.5 flex justify-between text-sm">
              <span className="text-slate-600">Amount due on delivery</span>
              <span className="font-bold text-rose-600">
                {formatINR(order.totalAmount)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
