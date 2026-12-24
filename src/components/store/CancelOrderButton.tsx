"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X, XCircle } from "lucide-react";

const CANCELLATION_REASONS = [
  "Ordered by mistake",
  "Want to change delivery address or phone",
  "Want to change product or quantity",
  "Expected delivery time is too long",
  "Found a better price elsewhere",
  "Other",
] as const;

export function CancelOrderButton({
  orderNumber,
  onCancelled,
}: {
  orderNumber: string;
  onCancelled?: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string>(
    CANCELLATION_REASONS[0]
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedReason) {
      setError("Please select a cancellation reason.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderNumber)}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: selectedReason }),
        }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to submit cancellation request");
        setLoading(false);
        return;
      }
      setOpen(false);
      setLoading(false);
      if (onCancelled) {
        onCancelled();
      } else {
        router.refresh();
      }
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
      >
        <XCircle className="h-3.5 w-3.5" />
        <span>Cancel order</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => !loading && setOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-5 sm:p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Select cancellation reason
              </h3>
              <button
                type="button"
                disabled={loading}
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2">
              {CANCELLATION_REASONS.map((option) => {
                const isSelected = selectedReason === option;
                return (
                  <label
                    key={option}
                    className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${
                      isSelected
                        ? "border-rose-400 bg-rose-50/50 font-medium text-slate-900"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="cancelReason"
                      value={option}
                      checked={isSelected}
                      onChange={() => setSelectedReason(option)}
                      className="h-4 w-4 accent-rose-600"
                    />
                    <span>{option}</span>
                  </label>
                );
              })}
            </div>

            {error && <p className="text-xs text-rose-600">{error}</p>}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Keep Order
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Confirm Cancel</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
