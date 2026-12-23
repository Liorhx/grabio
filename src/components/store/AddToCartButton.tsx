"use client";

import React, { useState } from "react";
import { Check, Loader2, Plus } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

export function AddToCartButton({
  productId,
  disabled,
}: {
  productId: string;
  disabled?: boolean;
}) {
  const { addToCart } = useStore();
  const [status, setStatus] = useState<"idle" | "loading" | "added" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleAdd() {
    if (disabled || status === "loading") return;
    setStatus("loading");
    setErrorMsg("");
    const res = await addToCart(productId, 1);
    if (res.ok) {
      setStatus("added");
      setTimeout(() => setStatus("idle"), 1500);
    } else {
      setStatus("error");
      setErrorMsg(res.error || "Could not add");
      setTimeout(() => setStatus("idle"), 2200);
    }
  }

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={handleAdd}
        disabled={disabled || status === "loading"}
        className={`w-full inline-flex items-center justify-center gap-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
          disabled
            ? "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
            : status === "added"
              ? "border-emerald-600 bg-emerald-600 text-white"
              : "border-rose-300 bg-white text-rose-600 hover:bg-rose-50"
        }`}
      >
        {status === "loading" ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Adding...</span>
          </>
        ) : status === "added" ? (
          <>
            <Check className="h-4 w-4" />
            <span>Added</span>
          </>
        ) : disabled ? (
          <span>Out of Stock</span>
        ) : (
          <>
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </>
        )}
      </button>
      {status === "error" && errorMsg && (
        <p className="mt-1 text-[11px] text-rose-600 text-center">{errorMsg}</p>
      )}
    </div>
  );
}
