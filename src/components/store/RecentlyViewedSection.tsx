"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { formatINR } from "@/lib/utils/format";

interface RecentlyViewedItem {
  slug: string;
  name: string;
  price: number;
  originalPrice?: number;
  image: string;
}

function loadRecentlyViewed(excludeSlug?: string): RecentlyViewedItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("grabio_recently_viewed");
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentlyViewedItem[];
    return Array.isArray(parsed)
      ? parsed.filter((i) => i.slug !== excludeSlug).slice(0, 4)
      : [];
  } catch {
    return [];
  }
}

export function RecentlyViewedSection({ excludeSlug }: { excludeSlug?: string }) {
  const [items] = useState<RecentlyViewedItem[]>(() =>
    loadRecentlyViewed(excludeSlug)
  );

  if (items.length === 0) return null;

  return (
    <section className="mt-12">
      <h2 className="text-lg font-bold text-slate-900">Recently Viewed</h2>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {items.map((item) => (
          <Link
            key={item.slug}
            href={`/products/${item.slug}`}
            className="group rounded-2xl border border-slate-200 bg-white p-3 transition-shadow hover:shadow-md"
          >
            <div className="relative aspect-square overflow-hidden rounded-xl bg-slate-100">
              <Image
                src={item.image || "/images/placeholder-product.svg"}
                alt={item.name}
                fill
                sizes="(max-width: 640px) 45vw, 22vw"
                loading="lazy"
                className="object-cover transition-transform group-hover:scale-105"
              />
            </div>
            <p className="mt-2 line-clamp-1 text-sm font-semibold text-slate-900">
              {item.name}
            </p>
            <p className="mt-0.5 text-sm font-bold text-emerald-700">
              {formatINR(item.price)}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
