import Image from "next/image";
import Link from "next/link";
import { Package, ShieldCheck, Truck } from "lucide-react";
import { getValidGuestSession } from "@/lib/auth/guest-session";
import { getGuestOrders } from "@/lib/services/orders";
import {
  formatDateTimeIN,
  formatINR,
  getEstimatedDeliveryDate,
} from "@/lib/utils/format";
import { CANCELLABLE_BY_CUSTOMER_STATUSES } from "@/types";
import { OrderStatusBadge } from "@/components/store/OrderStatusBadge";
import { OrderProgressTracker } from "@/components/store/OrderProgressTracker";
import { CancelOrderButton } from "@/components/store/CancelOrderButton";
import { InvoiceDownloadButton } from "@/components/store/InvoiceDownloadButton";

export const dynamic = "force-dynamic";

export default async function MyOrdersPage() {
  const session = await getValidGuestSession();
  const orders = session ? await getGuestOrders(session.guestId) : [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">My Orders</h1>

        <Link
          href="/track-order"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>Track Another Order</span>
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Package className="mx-auto h-12 w-12 text-slate-300" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            No orders found on this device
          </h2>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            Placed an order from another device? Track it anytime using your order number and mobile number.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/track-order"
              className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Track Order
            </Link>
            <Link
              href="/"
              className="rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Start Shopping
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const canCancel = CANCELLABLE_BY_CUSTOMER_STATUSES.includes(
              order.status
            );

            return (
              <article
                key={order._id}
                className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        href={`/order-confirmation/${encodeURIComponent(order.orderNumber)}`}
                        className="text-base sm:text-lg font-bold text-slate-900 hover:text-rose-600"
                      >
                        #{order.orderNumber}
                      </Link>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Placed on {formatDateTimeIN(order.createdAt)} · Cash on Delivery
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-emerald-700">
                      Est. delivery within 7 days (by{" "}
                      {getEstimatedDeliveryDate(order.createdAt)})
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-slate-500">Total</p>
                    <p className="text-lg font-bold text-slate-900">
                      {formatINR(order.totalAmount)}
                    </p>
                  </div>
                </div>

                <OrderProgressTracker status={order.status} />

                <ul className="divide-y divide-slate-100">
                  {order.items.map((item) => (
                    <li
                      key={`${order._id}-${item.sku}`}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                          <Image
                            src={item.image || "/images/placeholder-product.svg"}
                            alt={item.name}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            Qty {item.quantity} &times; {formatINR(item.unitPrice)}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-slate-900 shrink-0">
                        {formatINR(item.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.shipment?.trackingNumber && (
                  <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-xs text-sky-900 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-sky-700 shrink-0" />
                      <span>
                        Shipped via{" "}
                        <strong>{order.shipment.courierName || "Courier"}</strong>{" "}
                        · Tracking:{" "}
                        <strong className="font-mono">
                          {order.shipment.trackingNumber}
                        </strong>
                      </span>
                    </div>
                    {order.shipment.trackingUrl && (
                      <a
                        href={order.shipment.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold underline hover:text-sky-700"
                      >
                        Track Shipment
                      </a>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Link
                    href={`/order-confirmation/${encodeURIComponent(order.orderNumber)}`}
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    View Order Details &rarr;
                  </Link>

                  <div className="flex flex-wrap items-center gap-2">
                    <InvoiceDownloadButton
                      orderNumber={order.orderNumber}
                      status={order.status}
                    />
                    {canCancel && (
                      <CancelOrderButton orderNumber={order.orderNumber} />
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
