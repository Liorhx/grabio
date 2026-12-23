"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { formatINR } from "@/lib/utils/format";

export default function CartPage() {
  const { cart, isCartLoading, updateQuantity } = useStore();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  async function handleQtyChange(productId: string, nextQty: number) {
    setBusyId(productId);
    setActionError("");
    const res = await updateQuantity(productId, nextQty);
    if (!res.ok && res.error) {
      setActionError(res.error);
    }
    setBusyId(null);
  }

  if (isCartLoading && cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="animate-pulse space-y-4">
          <div className="h-7 w-48 rounded bg-slate-200" />
          <div className="h-32 rounded-xl bg-slate-200" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center gap-2 text-sm">
        <span className="font-semibold text-slate-900">Shopping Cart</span>
        <span className="text-slate-400">&gt;</span>
        <span className="text-slate-500">Review Order</span>
      </div>

      {actionError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {actionError}
        </div>
      )}

      {cart.items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <ShoppingBag className="mx-auto h-12 w-12 text-slate-300" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Your cart is empty
          </h2>
          <Link
            href="/"
            className="mt-5 inline-flex items-center rounded-lg bg-rose-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            {cart.hasUnavailableItems && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <p>
                  One or more items are currently unavailable. Please remove them to continue.
                </p>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Items
              </span>
              <span className="text-xs text-slate-500">
                {cart.itemCount} {cart.itemCount === 1 ? "item" : "items"}
              </span>
            </div>

            <div className="space-y-3">
              {cart.items.map((item) => (
                <div
                  key={item.productId}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Link
                      href={`/products/${item.slug}`}
                      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100"
                    >
                      <Image
                        src={item.image || "/images/placeholder-product.svg"}
                        alt={item.name}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </Link>

                    <div className="min-w-0">
                      <Link
                        href={`/products/${item.slug}`}
                        className="block truncate text-sm font-medium text-slate-900 hover:text-rose-600"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatINR(item.price)} &times; {item.quantity}
                      </p>
                      {!item.isAvailable && (
                        <p className="mt-0.5 text-xs font-medium text-rose-600">
                          Currently unavailable
                        </p>
                      )}
                      <button
                        type="button"
                        disabled={busyId === item.productId}
                        onClick={() => handleQtyChange(item.productId, 0)}
                        className="mt-1 text-xs font-semibold text-slate-700 hover:text-rose-600"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="text-sm font-bold text-slate-900">
                      {formatINR(item.price * item.quantity)}
                    </span>

                    <div className="inline-flex items-center rounded-lg border border-rose-300 bg-white">
                      <button
                        type="button"
                        disabled={busyId === item.productId}
                        onClick={() =>
                          handleQtyChange(item.productId, item.quantity - 1)
                        }
                        className="px-2.5 py-1 text-rose-600 hover:bg-rose-50 rounded-l-lg"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-semibold text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={
                          busyId === item.productId ||
                          item.quantity >= Math.min(20, item.stock)
                        }
                        onClick={() =>
                          handleQtyChange(item.productId, item.quantity + 1)
                        }
                        className="px-2.5 py-1 text-rose-600 hover:bg-rose-50 rounded-r-lg disabled:opacity-40"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <aside className="lg:col-span-5 h-fit space-y-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Bill Summary
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex justify-between text-sm text-slate-700">
                <span>Item total</span>
                <span>{formatINR(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm text-slate-700">
                <span>Delivery</span>
                <span className="font-semibold text-emerald-700">FREE</span>
              </div>
              <div className="border-t border-slate-100 pt-3 flex justify-between text-base font-bold text-slate-900">
                <span>Total</span>
                <span>{formatINR(cart.totalAmount)}</span>
              </div>
            </div>

            {cart.totalSavings > 0 && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-slate-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  <strong className="font-bold">
                    {formatINR(cart.totalSavings)}
                  </strong>{" "}
                  saved so far on this order
                </span>
              </div>
            )}

            <Link
              href={cart.hasUnavailableItems ? "#" : "/checkout"}
              aria-disabled={cart.hasUnavailableItems}
              className={`w-full inline-flex items-center justify-center rounded-lg px-5 py-3 text-sm font-semibold text-white transition-colors ${
                cart.hasUnavailableItems
                  ? "bg-slate-300 cursor-not-allowed pointer-events-none"
                  : "bg-rose-600 hover:bg-rose-700"
              }`}
            >
              Continue
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
