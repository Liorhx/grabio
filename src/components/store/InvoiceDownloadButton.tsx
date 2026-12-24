"use client";

import React, { useState } from "react";
import { FileText, Info, Loader2, X } from "lucide-react";
import type { OrderStatus } from "@/types";

const CONFIRMED_STATUSES: readonly OrderStatus[] = [
  "Confirmed",
  "Processing",
  "Submitted to Supplier",
  "Shipped",
  "Out for Delivery",
  "Delivered",
  "Returned",
  "Refunded",
];

export function InvoiceDownloadButton({
  orderNumber,
  status,
}: {
  orderNumber: string;
  status: OrderStatus;
}) {
  const [loading, setLoading] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const available = CONFIRMED_STATUSES.includes(status);

  async function handleClick() {
    if (!available) {
      setNoticeMessage("Invoice will be available when order is confirmed.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderNumber)}/invoice`,
        { cache: "no-store" }
      );

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setNoticeMessage(
          data.error || "Invoice will be available when order is confirmed."
        );
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `GRABIO-Invoice-${orderNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setNoticeMessage("Unable to download invoice right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <FileText className="h-3.5 w-3.5" />
        )}
        <span>Invoice</span>
      </button>

      {noticeMessage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setNoticeMessage(null)}
        >
          <div
            className="flex items-center gap-3 rounded-xl bg-white px-4 py-3.5 shadow-xl border border-slate-200 max-w-md w-full justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5">
              <Info className="h-5 w-5 text-sky-600 shrink-0" />
              <span className="text-sm font-medium text-slate-800">
                {noticeMessage}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setNoticeMessage(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close notice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
