"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  X,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { formatINR } from "@/lib/utils/format";

const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `idem_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, isCartLoading, updateQuantity, refreshCart } = useStore();
  const idempotencyKey = useMemo(() => createIdempotencyKey(), []);

  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    pincode: "",
    state: "",
    city: "",
    houseNumber: "",
    street: "",
    landmark: "",
    deliveryInstructions: "",
  });

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [normalizedPhone, setNormalizedPhone] = useState("");

  function updateField(field: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleQtyChange(productId: string, nextQty: number) {
    setBusyId(productId);
    setError("");
    const res = await updateQuantity(productId, nextQty);
    if (!res.ok && res.error) {
      setError(res.error);
    }
    setBusyId(null);
  }

  function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const cleanPhone = form.phone.replace(/\D/g, "");
    const phone10 =
      cleanPhone.length === 12 && cleanPhone.startsWith("91")
        ? cleanPhone.slice(2)
        : cleanPhone.length === 11 && cleanPhone.startsWith("0")
          ? cleanPhone.slice(1)
          : cleanPhone;

    if (!/^[6-9]\d{9}$/.test(phone10)) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!/^[1-9]\d{5}$/.test(form.pincode.trim())) {
      setError("Please enter a valid 6-digit pincode.");
      return;
    }

    setNormalizedPhone(phone10);
    setConfirmOpen(true);
  }

  async function handlePlaceOrder() {
    if (submitting) return;
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          phone: normalizedPhone,
          paymentMethod: "COD",
          idempotencyKey,
        }),
      });
      const data = (await res.json()) as {
        order?: { orderNumber: string };
        error?: string;
      };

      if (!res.ok || !data.order) {
        setConfirmOpen(false);
        setError(data.error || "Could not place order. Please check your details.");
        setSubmitting(false);
        return;
      }

      await refreshCart();
      router.push(
        `/order-confirmation/${encodeURIComponent(data.order.orderNumber)}`
      );
    } catch {
      setConfirmOpen(false);
      setError("Network error while placing order. Please try again.");
      setSubmitting(false);
    }
  }

  if (isCartLoading && cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="animate-pulse h-64 rounded-xl bg-slate-200" />
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-slate-300" />
        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          Your cart is empty
        </h1>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-lg bg-rose-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
        >
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center gap-2 text-sm">
        <Link href="/cart" className="text-slate-500 hover:text-slate-900">
          Shopping Cart
        </Link>
        <span className="text-slate-400">&gt;</span>
        <span className="font-semibold text-slate-900">Review Order</span>
      </div>

      <form
        onSubmit={handleReviewSubmit}
        className="grid grid-cols-1 gap-8 lg:grid-cols-12"
      >
        <div className="lg:col-span-7 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Address
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Please add your address
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => updateField("fullName", e.target.value)}
                placeholder="Customer Name *"
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />

              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="Mobile Number *"
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />
            </div>

            <input
              type="text"
              required
              value={form.houseNumber}
              onChange={(e) => updateField("houseNumber", e.target.value)}
              placeholder="House / Flat / Building (Address Line 1) *"
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
            />

            <input
              type="text"
              required
              value={form.street}
              onChange={(e) => updateField("street", e.target.value)}
              placeholder="Street / Locality / Area (Address Line 2) *"
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
            />

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <input
                type="text"
                required
                inputMode="numeric"
                maxLength={6}
                value={form.pincode}
                onChange={(e) => updateField("pincode", e.target.value)}
                placeholder="Pincode *"
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />

              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => updateField("city", e.target.value)}
                placeholder="City *"
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />

              <select
                required
                value={form.state}
                onChange={(e) => updateField("state", e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
              >
                <option value="">State *</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <input
                type="text"
                value={form.landmark}
                onChange={(e) => updateField("landmark", e.target.value)}
                placeholder="Landmark (Optional)"
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />

              <input
                type="text"
                value={form.deliveryInstructions}
                onChange={(e) =>
                  updateField("deliveryInstructions", e.target.value)
                }
                placeholder="Delivery instructions (Optional)"
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Payment
            </h2>
            <p className="text-xs text-slate-400">Payment Method</p>
            <div className="flex items-center gap-2.5 pt-1">
              <span className="flex h-4 w-4 items-center justify-center rounded-full border-4 border-rose-600" />
              <span className="text-sm font-medium text-slate-900">
                Cash On Delivery
              </span>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5 h-fit space-y-4">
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
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    <Image
                      src={item.image || "/images/placeholder-product.svg"}
                      alt={item.name}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatINR(item.price)} &times; {item.quantity}
                    </p>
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

                <div className="flex flex-col items-end gap-1.5 shrink-0">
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
                      className="px-2 py-0.5 text-rose-600 hover:bg-rose-50 rounded-l-lg"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-semibold text-slate-900">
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
                      className="px-2 py-0.5 text-rose-600 hover:bg-rose-50 rounded-r-lg disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 pt-1">
            Bill Summary
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2.5 text-sm">
            <div className="flex justify-between text-slate-700">
              <span>Item total</span>
              <span>{formatINR(cart.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>Delivery</span>
              <span className="font-semibold text-emerald-700">FREE</span>
            </div>
            <div className="border-t border-slate-100 pt-2.5 flex justify-between text-base font-bold text-slate-900">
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

          <button
            type="submit"
            disabled={submitting || cart.hasUnavailableItems}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-5 py-3 text-sm font-semibold text-white hover:bg-rose-700 disabled:bg-slate-300"
          >
            <span>Order Now</span>
          </button>
        </aside>
      </form>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Confirm order
              </h3>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600">
              You are about to place your order with Cash on Delivery!
            </p>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handlePlaceOrder}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Place order</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
