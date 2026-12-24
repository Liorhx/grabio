"use client";

import React, { useState } from "react";
import { Loader2, Minus, Plus } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { trackEvent } from "@/lib/fpixel";

export function AddToCartButton({
  productId,
  disabled,
  productMeta,
}: {
  productId: string;
  disabled?: boolean;
  productMeta?: { name: string; sku: string; price: number };
}) {
  const { cart, addToCart, updateQuantity } = useStore();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const existingItem = cart.items.find((i) => i.productId === productId);
  const qty = existingItem?.quantity ?? 0;

  async function handleAdd() {
    if (disabled || loading) return;
    setLoading(true);
    setErrorMsg("");
    const res = await addToCart(productId, 1);
    setLoading(false);
    if (res.ok && productMeta) {
      trackEvent("AddToCart", {
        content_ids: [productMeta.sku],
        content_name: productMeta.name,
        content_type: "product",
        value: productMeta.price,
        currency: "INR",
      });
    } else if (!res.ok) {
      setErrorMsg(res.error || "Could not add");
      setTimeout(() => setErrorMsg(""), 2200);
    }
  }

  async function handleStep(nextQty: number) {
    if (loading) return;
    setLoading(true);
    setErrorMsg("");
    const res = await updateQuantity(productId, nextQty);
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Could not update");
      setTimeout(() => setErrorMsg(""), 2200);
    }
  }

  return (
    <div className="w-full">
      {qty > 0 ? (
        <div className="flex h-9 w-full items-center justify-between rounded-lg border border-rose-300 bg-white px-1.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleStep(qty - 1)}
            className="rounded p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-40"
            aria-label="Decrease quantity"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="text-xs sm:text-sm font-semibold text-rose-600">
            {loading ? "..." : qty}
          </span>
          <button
            type="button"
            disabled={
              loading ||
              (existingItem ? qty >= Math.min(20, existingItem.stock) : false)
            }
            onClick={() => handleStep(qty + 1)}
            className="rounded p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-40"
            aria-label="Increase quantity"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleAdd}
          disabled={disabled || loading}
          className={`h-9 w-full inline-flex items-center justify-center gap-1 rounded-lg border px-3 text-xs sm:text-sm font-medium transition-colors ${
            disabled
              ? "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
              : "border-rose-300 bg-white text-rose-600 hover:bg-rose-50"
          }`}
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : disabled ? (
            <span>Out of Stock</span>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </>
          )}
        </button>
      )}
      {errorMsg && (
        <p className="mt-1 text-[11px] text-rose-600 text-center">{errorMsg}</p>
      )}
    </div>
  );
}
