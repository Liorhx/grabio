import Link from "next/link";
import { listAdminCustomers } from "@/lib/services/admin";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const customers = await listAdminCustomers(1, 30);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">
          Customer Directory
        </h1>
        <p className="text-xs text-slate-500">
          Aggregated guest shopper profiles, total orders, and lifetime order value
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Orders</th>
              <th className="px-4 py-3">Total Value</th>
              <th className="px-4 py-3">Recent Order History</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {customers.map((c) => (
              <tr key={c.customerKey} className="align-top hover:bg-slate-50">
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-900">{c.fullName}</p>
                  <p className="text-xs text-slate-500">{c.phone}</p>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {c.city}, {c.state}
                </td>
                <td className="px-4 py-3 font-semibold text-slate-900">
                  {c.totalOrders}
                </td>
                <td className="px-4 py-3 font-bold text-emerald-700">
                  {formatINR(c.totalSpent)}
                </td>
                <td className="px-4 py-3">
                  <ul className="space-y-1 text-xs">
                    {c.recentOrders.map((ord) => (
                      <li key={ord.orderNumber} className="flex items-center gap-2">
                        <Link
                          href={`/admin/orders/${ord.orderNumber}`}
                          className="font-mono font-semibold text-emerald-700 hover:underline"
                        >
                          {ord.orderNumber}
                        </Link>
                        <span className="text-slate-600">
                          ({ord.status} • {formatINR(ord.totalAmount)})
                        </span>
                        <span className="text-slate-400">
                          {formatDateTimeIN(ord.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            ))}
            {customers.length === 0 && (
              <tr>
                <td colSpan={5} className="py-10 text-center text-slate-500">
                  No customer orders recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
