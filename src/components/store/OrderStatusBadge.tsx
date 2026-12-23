import type { OrderStatus } from "@/types";

const STATUS_STYLES: Record<OrderStatus, string> = {
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  Confirmed: "bg-sky-50 text-sky-800 border-sky-200",
  Processing: "bg-indigo-50 text-indigo-800 border-indigo-200",
  "Submitted to Supplier": "bg-violet-50 text-violet-800 border-violet-200",
  Shipped: "bg-blue-50 text-blue-800 border-blue-200",
  "Out for Delivery": "bg-cyan-50 text-cyan-800 border-cyan-200",
  Delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  "Cancellation Requested": "bg-orange-50 text-orange-800 border-orange-200",
  Cancelled: "bg-rose-50 text-rose-800 border-rose-200",
  Returned: "bg-slate-100 text-slate-800 border-slate-300",
  Refunded: "bg-teal-50 text-teal-800 border-teal-200",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const cls = STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      {status}
    </span>
  );
}
