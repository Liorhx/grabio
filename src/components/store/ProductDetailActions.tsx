"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Minus, Plus, ShoppingCart } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import type { ProductDTO } from "@/types";

const RECENTLY_VIEWED_KEY = "grabio_recently_viewed";

interface RecentlyViewedItem {
  slug: string;
  name: string;
  price: number;
  originalPrice?: number;
  image: string;
}

export function ProductDetailActions({ product }: { product: ProductDTO }) {
  const router = useRouter();
  const { addToCart } = useStore();
  const maxQty = Math.min(20, Math.max(0, product.stock));
  const [quantity, setQuantity] = useState(1);
  const [loadingMode, setLoadingMode] = useState<"cart" | "buy" | null>(null);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const primaryImage =
        product.images.find((i) => i.isPrimary)?.url ||
        product.images[0]?.url ||
        "/images/placeholder-product.svg";
      const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      const existing: RecentlyViewedItem[] = raw ? JSON.parse(raw) : [];
      const filtered = existing.filter((item) => item.slug !== product.slug);
      const updated: RecentlyViewedItem[] = [
        {
          slug: product.slug,
          name: product.name,
          price: product.price,
          originalPrice: product.originalPrice,
          image: primaryImage,
        },
        ...filtered,
      ].slice(0, 8);
      localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated));
    } catch {
      // Ignore localStorage failures
    }
  }, [product]);

  async function handleAddToCart() {
    if (maxQty < 1 || loadingMode) return;
    setLoadingMode("cart");
    setError("");
    const res = await addToCart(product._id, quantity);
    setLoadingMode(null);
    if (res.ok) {
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 1800);
    } else {
      setError(res.error || "Unable to add to cart");
    }
  }

  async function handleBuyNow() {
    if (maxQty < 1 || loadingMode) return;
    setLoadingMode("buy");
    setError("");
    const res = await addToCart(product._id, quantity);
    if (res.ok) {
      router.push("/checkout");
    } else {
      setLoadingMode(null);
      setError(res.error || "Unable to proceed to checkout");
    }
  }

  const outOfStock = maxQty < 1;

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="inline-flex h-12 items-center justify-between rounded-lg border border-rose-300 bg-white px-2 sm:w-44">
          <button
            type="button"
            disabled={outOfStock || quantity <= 1}
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="p-2 text-rose-600 hover:bg-rose-50 rounded disabled:opacity-40"
            aria-label="Decrease quantity"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-rose-600">
            {outOfStock ? 0 : quantity}
          </span>
          <button
            type="button"
            disabled={outOfStock || quantity >= maxQty}
            onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
            className="p-2 text-rose-600 hover:bg-rose-50 rounded disabled:opacity-40"
            aria-label="Increase quantity"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleBuyNow}
          disabled={outOfStock || loadingMode !== null}
          className="h-12 flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-6 text-sm font-semibold text-white hover:bg-rose-700 disabled:bg-slate-300"
        >
          {loadingMode === "buy" && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{outOfStock ? "Out of Stock" : "Buy Now"}</span>
        </button>
      </div>

      {!outOfStock && (
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={loadingMode !== null}
          className="h-11 w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          {loadingMode === "cart" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : addedSuccess ? (
            <Check className="h-4 w-4 text-emerald-600" />
          ) : (
            <ShoppingCart className="h-4 w-4" />
          )}
          <span>{addedSuccess ? "Added to Cart" : "Add to Cart"}</span>
        </button>
      )}
    </div>
  );
}
