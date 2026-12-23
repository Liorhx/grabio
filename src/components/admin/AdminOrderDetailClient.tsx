"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Save, Truck, XCircle } from "lucide-react";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";
import { ORDER_STATUSES, type OrderDTO, type OrderStatus } from "@/types";
import { OrderStatusBadge } from "@/components/store/OrderStatusBadge";

interface AdminOrderDetail extends OrderDTO {
  guestId: string;
  internalNotes: Array<{ note: string; author: string; createdAt: string }>;
}

export function AdminOrderDetailClient({
  initialOrder,
}: {
  initialOrder: AdminOrderDetail;
}) {
  const router = useRouter();
  const [order, setOrder] = useState<AdminOrderDetail>(initialOrder);
  const [status, setStatus] = useState<OrderStatus>(initialOrder.status);
  const [statusNotes, setStatusNotes] = useState("");
  const [courierName, setCourierName] = useState(
    initialOrder.shipment?.courierName || ""
  );
  const [trackingNumber, setTrackingNumber] = useState(
    initialOrder.shipment?.trackingNumber || ""
  );
  const [trackingUrl, setTrackingUrl] = useState(
    initialOrder.shipment?.trackingUrl || ""
  );
  const [refundStatus, setRefundStatus] = useState<"None" | "Initiated" | "Completed">(
    initialOrder.refund?.status || "None"
  );
  const [refundReference, setRefundReference] = useState(
    initialOrder.refund?.reference || ""
  );
  const [refundAmount, setRefundAmount] = useState(
    initialOrder.refund?.amount !== undefined ? String(initialOrder.refund.amount) : ""
  );
  const [internalNote, setInternalNote] = useState("");
  const [cancelNotes, setCancelNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  async function patchOrder(payload: Record<string, unknown>, successText: string) {
    setSaving(true);
    setMsg("");
    setError("");
    try {
      const res = await fetch(`/api/admin/orders/${order._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        order?: AdminOrderDetail;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setError(data.error || "Update failed");
      } else {
        setOrder(data.order);
        setStatus(data.order.status);
        setStatusNotes("");
        setInternalNote("");
        setMsg(successText);
        router.refresh();
      }
    } catch {
      setError("Network error while updating order");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Order #{order.orderNumber}
          </h1>
          <p className="text-xs text-slate-500">
            Placed {formatDateTimeIN(order.createdAt)} • {order.paymentMethod} (
            {order.paymentStatus}) • Guest ID:{" "}
            <span className="font-mono">{order.guestId}</span>
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      {order.status === "Cancellation Requested" && (
        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-5 space-y-3">
          <p className="text-sm font-bold text-orange-900">
            Customer Requested Cancellation
          </p>
          <p className="text-xs text-orange-800">
            Reason: {order.cancellation?.reason || "No reason provided"}
          </p>
          <input
            type="text"
            value={cancelNotes}
            onChange={(e) => setCancelNotes(e.target.value)}
            placeholder="Optional admin notes for approval/rejection..."
            className="w-full rounded-xl border border-orange-200 bg-white px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                patchOrder(
                  {
                    cancellationAction: "approve",
                    cancellationAdminNotes: cancelNotes,
                  },
                  "Cancellation approved and stock restored."
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Approve Cancellation</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                patchOrder(
                  {
                    cancellationAction: "reject",
                    status: "Confirmed",
                    cancellationAdminNotes: cancelNotes,
                  },
                  "Cancellation rejected; order moved to Confirmed."
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <XCircle className="h-4 w-4" />
              <span>Reject Request</span>
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            Update Order Status
          </h2>
          <div className="space-y-3">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={statusNotes}
              onChange={(e) => setStatusNotes(e.target.value)}
              placeholder="Status update notes (visible in history)..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                patchOrder(
                  { status, notes: statusNotes },
                  "Order status updated."
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Save Status</span>
            </button>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Truck className="h-4 w-4 text-emerald-600" />
              <span>Shipment Tracking</span>
            </h3>
            <input
              type="text"
              value={courierName}
              onChange={(e) => setCourierName(e.target.value)}
              placeholder="Courier name (e.g., Delhivery, BlueDart)"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="Tracking / AWB number"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono"
            />
            <input
              type="url"
              value={trackingUrl}
              onChange={(e) => setTrackingUrl(e.target.value)}
              placeholder="Tracking URL (https://...)"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                patchOrder(
                  { courierName, trackingNumber, trackingUrl },
                  "Shipment tracking saved."
                )
              }
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Save Tracking Info
            </button>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2 text-sm">
            <h2 className="text-base font-bold text-slate-900">
              Customer &amp; Delivery Address
            </h2>
            <p className="font-semibold text-slate-900">
              {order.shippingAddress.fullName}
            </p>
            <p className="text-slate-600">
              Mobile: {order.shippingAddress.phone}
            </p>
            <p className="text-slate-600">
              {order.shippingAddress.houseNumber},{" "}
              {order.shippingAddress.street}
              {order.shippingAddress.landmark
                ? `, Near ${order.shippingAddress.landmark}`
                : ""}
            </p>
            <p className="text-slate-600">
              {order.shippingAddress.city}, {order.shippingAddress.state} -{" "}
              {order.shippingAddress.pincode}
            </p>
            {order.shippingAddress.deliveryInstructions && (
              <p className="text-xs italic text-slate-500">
                Note: {order.shippingAddress.deliveryInstructions}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Refund Tracking
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={refundStatus}
                onChange={(e) =>
                  setRefundStatus(
                    e.target.value as "None" | "Initiated" | "Completed"
                  )
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="None">None</option>
                <option value="Initiated">Initiated</option>
                <option value="Completed">Completed</option>
              </select>
              <input
                type="text"
                value={refundReference}
                onChange={(e) => setRefundReference(e.target.value)}
                placeholder="Refund Ref #"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                placeholder="Amount (₹)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                patchOrder(
                  {
                    refundStatus,
                    refundReference,
                    refundAmount: refundAmount ? Number(refundAmount) : 0,
                  },
                  "Refund details updated."
                )
              }
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              Update Refund
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <h2 className="text-base font-bold text-slate-900">Order Items</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {order.items.map((item) => (
            <li key={item.sku} className="py-2 flex justify-between">
              <span>
                {item.name} ({item.sku}) × {item.quantity}
              </span>
              <span className="font-semibold">{formatINR(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <div className="border-t border-slate-100 pt-2 flex justify-between font-bold">
          <span>Total ({order.paymentMethod})</span>
          <span>{formatINR(order.totalAmount)}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-slate-900">Internal Notes</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              placeholder="Add private staff note..."
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={saving || !internalNote.trim()}
              onClick={() =>
                patchOrder({ internalNote }, "Internal note added.")
              }
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              Add Note
            </button>
          </div>
          <ul className="space-y-2 text-xs">
            {order.internalNotes.map((n, idx) => (
              <li key={idx} className="rounded-xl bg-slate-50 p-2.5">
                <p className="text-slate-800">{n.note}</p>
                <p className="mt-1 text-slate-400">
                  {n.author} • {formatDateTimeIN(n.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-slate-900">Status History</h2>
          <ol className="space-y-2 border-l-2 border-emerald-200 pl-3 text-xs">
            {order.statusHistory.map((h, idx) => (
              <li key={idx}>
                <p className="font-semibold text-slate-900">
                  {h.previousStatus ? `${h.previousStatus} → ` : ""}
                  {h.newStatus}
                </p>
                <p className="text-slate-500">
                  {formatDateTimeIN(h.changedAt)} by {h.changedBy}
                  {h.notes ? ` — ${h.notes}` : ""}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
