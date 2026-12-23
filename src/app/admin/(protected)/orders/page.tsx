import Link from "next/link";
import { listAdminOrders } from "@/lib/services/admin";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";
import { ORDER_STATUSES } from "@/types";
import { OrderStatusBadge } from "@/components/store/OrderStatusBadge";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const search = sp.q || "";
  const status = sp.status || "ALL";
  const page = Math.max(1, Number(sp.page || "1") || 1);

  const data = await listAdminOrders({ search, status, page, limit: 20 });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">
          Order Management
        </h1>
        <p className="text-xs text-slate-500">
          Search by order number, customer name, or mobile number and manage fulfillment
        </p>
      </div>

      <form
        method="GET"
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
      >
        <input
          type="search"
          name="q"
          defaultValue={search}
          placeholder="Search order #, customer name, or phone..."
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
        />
        <select
          name="status"
          defaultValue={status}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm"
        >
          <option value="ALL">All Statuses</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Filter
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Order #</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.orders.map((order) => (
              <tr key={order._id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs font-bold">
                  <Link
                    href={`/admin/orders/${order._id}`}
                    className="text-emerald-700 hover:underline"
                  >
                    {order.orderNumber}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-900">
                    {order.shippingAddress.fullName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {order.shippingAddress.phone} • {order.shippingAddress.city}
                  </p>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {order.items.reduce((acc, i) => acc + i.quantity, 0)} items
                </td>
                <td className="px-4 py-3 font-semibold text-slate-900">
                  {formatINR(order.totalAmount)}
                </td>
                <td className="px-4 py-3">
                  <OrderStatusBadge status={order.status} />
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {formatDateTimeIN(order.createdAt)}
                </td>
              </tr>
            ))}
            {data.orders.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500">
                  No orders matched your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
