import { listAdminActivities } from "@/lib/services/admin";
import { formatDateTimeIN } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function AdminActivityPage() {
  const activities = await listAdminActivities(60);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">
          Admin Activity Audit Log
        </h1>
        <p className="text-xs text-slate-500">
          Immutable log of administrative logins, catalog edits, and order actions
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Admin</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {activities.map((a) => (
              <tr key={a._id}>
                <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                  {formatDateTimeIN(a.createdAt)}
                </td>
                <td className="px-4 py-3 text-xs font-medium text-slate-800">
                  {a.adminEmail}
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                    {a.action}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-700">
                  {a.summary}
                </td>
              </tr>
            ))}
            {activities.length === 0 && (
              <tr>
                <td colSpan={4} className="py-10 text-center text-slate-500">
                  No admin activity recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
