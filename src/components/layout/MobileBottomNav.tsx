"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MapPin, Package, ShoppingBag } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { cart } = useStore();

  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/products/") ||
    pathname === "/checkout"
  ) {
    return null;
  }

  const items = [
    { href: "/", label: "Home", Icon: Home, badge: 0 },
    { href: "/orders", label: "Orders", Icon: Package, badge: 0 },
    { href: "/cart", label: "Cart", Icon: ShoppingBag, badge: cart.itemCount },
    { href: "/track-order", label: "Track", Icon: MapPin, badge: 0 },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white sm:hidden"
    >
      <div className="grid grid-cols-4 h-14">
        {items.map(({ href, label, Icon, badge }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? "text-rose-600" : "text-slate-600"
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {badge > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {badge}
                  </span>
                )}
              </div>
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
