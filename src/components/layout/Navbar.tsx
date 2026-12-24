"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Package,
  ShoppingCart,
  ShieldCheck,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { getWhatsAppSupportUrl } from "@/lib/utils/format";

export function Navbar() {
  const { cart } = useStore();
  const pathname = usePathname();
  const router = useRouter();

  const isMobileSubpage =
    pathname.startsWith("/products/") || pathname === "/checkout";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 sm:h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {isMobileSubpage && (
              <button
                type="button"
                onClick={() => router.back()}
                aria-label="Go back"
                className="sm:hidden rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}

            <Link
              href="/"
              className="flex items-center gap-2 text-lg sm:text-xl font-bold tracking-tight text-slate-900"
            >
              <Image
                src="/images/grabio-logo.png"
                alt="GRABIO"
                width={36}
                height={36}
                priority
                className="h-8 w-8 sm:h-9 sm:w-9 object-contain"
              />
              <span>GRABIO</span>
            </Link>
          </div>

          <nav className="flex items-center gap-2.5 sm:gap-4">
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
              className={`${
                isMobileSubpage ? "inline-flex" : "hidden sm:inline-flex"
              } relative items-center gap-2 rounded-lg sm:border sm:border-slate-200 bg-white p-1.5 sm:px-3 sm:py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors`}
              aria-label="Shopping Cart"
            >
              <ShoppingCart className="h-5 w-5 sm:h-4 sm:w-4 text-rose-600" />
              <span className="hidden sm:inline">Cart</span>
              {cart.itemCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] sm:text-xs font-bold text-white">
                  {cart.itemCount}
                </span>
              )}
            </Link>

            <a
              href={getWhatsAppSupportUrl("Hi Grabio, I need help with an order.")}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp support"
              title="WhatsApp Support (+91 9044914653)"
              className="inline-flex items-center justify-center rounded-full transition-transform hover:scale-105"
            >
              <WhatsAppIcon className="h-8 w-8" />
            </a>
          </nav>
        </div>
      </div>
    </header>
  );
}
