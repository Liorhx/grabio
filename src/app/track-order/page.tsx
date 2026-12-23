"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";
import { CANCELLABLE_BY_CUSTOMER_STATUSES, type OrderDTO } from "@/types";
import { OrderStatusBadge } from "@/components/store/OrderStatusBadge";
import { OrderProgressTracker } from "@/components/store/OrderProgressTracker";
import { CancelOrderButton } from "@/components/store/CancelOrderButton";

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const [step, setStep] = useState<"request" | "verify" | "done">("request");
  const [orderNumber, setOrderNumber] = useState(
    searchParams.get("orderNumber") || ""
  );
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [demoHint, setDemoHint] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<OrderDTO | null>(null);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfoMsg("");
    setDemoHint("");
    setLoading(true);

    try {
      const res = await fetch("/api/orders/recover/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, phone }),
      });
      const data = (await res.json()) as {
        message?: string;
        demoOtp?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Unable to request verification code");
        setLoading(false);
        return;
      }

      setInfoMsg(
        data.message ||
          "If an order matches these details, a 6-digit verification code has been sent."
      );
      if (data.demoOtp) {
        setDemoHint(data.demoOtp);
      }
      setStep("verify");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/orders/recover/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, phone, otp }),
      });
      const data = (await res.json()) as { order?: OrderDTO; error?: string };
      if (!res.ok || !data.order) {
        setError(data.error || "Verification failed");
        setLoading(false);
        return;
      }

      setOrder(data.order);
      setStep("done");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function reloadRecoveredOrder() {
    if (!order) return;
    const res = await fetch(
      `/api/orders/${encodeURIComponent(order.orderNumber)}`
    );
    if (res.ok) {
      const data = (await res.json()) as { order?: OrderDTO };
      if (data.order) setOrder(data.order);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="text-center space-y-2">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Track Order
        </h1>
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          Enter your order number and registered mobile number to check live order status and delivery details.
        </p>
      </div>

      {step !== "done" && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}
          {infoMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {infoMsg}
              {demoHint && (
                <p className="mt-1 font-mono text-xs font-bold">
                  Demo verification code: {demoHint}
                </p>
              )}
            </div>
          )}

          {step === "request" ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Order Number *
                </label>
                <input
                  type="text"
                  required
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
                  placeholder="GRB-20261223-A1B2C3"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono uppercase text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Registered Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile used during checkout"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                <span>Send Verification Code</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  6-Digit Verification Code *
                </label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-center font-mono text-lg tracking-widest text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  <span>Verify &amp; View Order</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep("request");
                    setOtp("");
                    setError("");
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Back
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {step === "done" && order && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Order #{order.orderNumber}
              </h2>
              <p className="text-xs text-slate-500">
                Placed on {formatDateTimeIN(order.createdAt)} •{" "}
                {order.paymentMethod}
              </p>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>

          <OrderProgressTracker status={order.status} />

          {order.shipment?.trackingNumber && (
            <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 text-sm text-sky-900 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-sky-700" />
                <span>
                  Courier:{" "}
                  <strong>{order.shipment.courierName || "Assigned"}</strong> •
                  Tracking:{" "}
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
                  className="font-semibold underline"
                >
                  Track Shipment
                </a>
              )}
            </div>
          )}

          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-2">
              Status Timeline
            </h3>
            <ol className="space-y-2 border-l-2 border-emerald-200 pl-4">
              {order.statusHistory.map((h, idx) => (
                <li key={idx} className="text-xs">
                  <p className="font-semibold text-slate-900">{h.newStatus}</p>
                  <p className="text-slate-500">
                    {formatDateTimeIN(h.changedAt)}
                    {h.notes ? ` — ${h.notes}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-2">Items</h3>
            <ul className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <li
                  key={item.sku}
                  className="py-2.5 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative h-12 w-12 overflow-hidden rounded-lg bg-slate-100">
                      <Image
                        src={item.image || "/images/placeholder-product.svg"}
                        alt={item.name}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        Qty {item.quantity} × {formatINR(item.unitPrice)}
                      </p>
                    </div>
                  </div>
                  <span className="font-bold text-slate-900">
                    {formatINR(item.lineTotal)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 border-t border-slate-100 pt-3 flex justify-between font-extrabold text-slate-900">
              <span>Total Amount ({order.paymentMethod})</span>
              <span>{formatINR(order.totalAmount)}</span>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
            <p className="font-bold text-slate-900">Delivery Address</p>
            <p className="mt-1">{order.shippingAddress.fullName}</p>
            <p>
              {order.shippingAddress.houseNumber}, {order.shippingAddress.street}
            </p>
            <p>
              {order.shippingAddress.city}, {order.shippingAddress.state} -{" "}
              {order.shippingAddress.pincode}
            </p>
            <p className="mt-1 font-medium">
              Mobile: {order.shippingAddress.phone}
            </p>
          </div>

          {CANCELLABLE_BY_CUSTOMER_STATUSES.includes(order.status) && (
            <CancelOrderButton
              orderNumber={order.orderNumber}
              onCancelled={reloadRecoveredOrder}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-12">
          <div className="animate-pulse h-64 rounded-2xl bg-slate-200" />
        </div>
      }
    >
      <TrackOrderContent />
    </Suspense>
  );
}
