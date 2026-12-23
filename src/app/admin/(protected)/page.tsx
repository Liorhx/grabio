import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  IndianRupee,
  Package,
  ShoppingBag,
  XCircle,
} from "lucide-react";
import { getDashboardMetrics } from "@/lib/services/admin";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";
import { OrderStatusBadge } from "@/components/store/OrderStatusBadge";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const { metrics, recentOrders } = await getDashboardMetrics();

  const cards = [
    {
      label: "Total Orders",
      value: String(metrics.totalOrders),
      icon: ShoppingBag,
      tone: "text-slate-900 bg-slate-100",
    },
    {
      label: "Today's Orders",
      value: String(metrics.todaysOrders),
      icon: Package,
      tone: "text-indigo-700 bg-indigo-50",
    },
    {
      label: "Total Revenue",
      value: formatINR(metrics.totalRevenue),
      icon: IndianRupee,
      tone: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "Pending Orders",
      value: String(metrics.pendingOrders),
      icon: Clock,
      tone: "text-amber-700 bg-amber-50",
    },
    {
      label: "Delivered Orders",
      value: String(metrics.deliveredOrders),
      icon: CheckCircle2,
      tone: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "Cancelled Orders",
      value: String(metrics.cancelledOrders),
      icon: XCircle,
      tone: "text-rose-700 bg-rose-50",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  {card.label}
                </span>
                <span className={`rounded-lg p-1.5 ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Recent Orders</h3>
            <p className="text-xs text-slate-500">
              Latest customer orders across all statuses
            </p>
          </div>
          <Link
            href="/admin/orders"
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Manage all orders &rarr;
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No orders placed yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Order #</th>
                  <th className="py-2.5 pr-4">Customer</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentOrders.map((order) => (
                  <tr key={order._id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-mono text-xs font-bold">
                      <Link
                        href={`/admin/orders/${order._id}`}
                        className="text-emerald-700 hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-900">
                        {order.shippingAddress.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {order.shippingAddress.city} • {order.shippingAddress.phone}
                      </p>
                    </td>
                    <td className="py-3 pr-4 font-semibold text-slate-900">
                      {formatINR(order.totalAmount)}
                    </td>
                    <td className="py-3 pr-4">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="py-3 text-xs text-slate-500">
                      {formatDateTimeIN(order.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
