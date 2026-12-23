"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Package,
  ShoppingBag,
  ShoppingCart,
  ShieldCheck,
  Menu,
  X,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

export function Navbar() {
  const { cart } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="sm:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link
              href="/"
              className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600 text-white">
                <ShoppingBag className="h-4 w-4" />
              </span>
              <span>GRABIO</span>
            </Link>
          </div>

          <nav className="flex items-center gap-2 sm:gap-4">
            <Link
              href="/orders"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              <Package className="h-4 w-4 text-slate-500" />
              <span>My Orders</span>
            </Link>

            <Link
              href="/track-order"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              <ShieldCheck className="h-4 w-4 text-slate-500" />
              <span>Track Order</span>
            </Link>

            <Link
              href="/cart"
              className="relative inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <ShoppingCart className="h-4 w-4 text-rose-600" />
              <span className="hidden sm:inline">Cart</span>
              {cart.itemCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-xs font-bold text-white">
                  {cart.itemCount}
                </span>
              )}
            </Link>
          </nav>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-100 py-3 sm:hidden">
            <div className="flex flex-wrap gap-2">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-800"
              >
                Products
              </Link>
              <Link
                href="/orders"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-800"
              >
                My Orders
              </Link>
              <Link
                href="/track-order"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-800"
              >
                Track Order
              </Link>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
