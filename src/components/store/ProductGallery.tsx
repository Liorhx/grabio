"use client";

import React, { useState } from "react";
import Image from "next/image";
import type { ProductImage } from "@/types";

export function ProductGallery({
  images,
  productName,
}: {
  images: ProductImage[];
  productName: string;
}) {
  const safeImages =
    images.length > 0
      ? images
      : [{ url: "/images/placeholder-product.svg", alt: productName }];
  const [selectedIndex, setSelectedIndex] = useState(0);
  const active = safeImages[selectedIndex] || safeImages[0];

  return (
    <div className="space-y-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <Image
          src={active.url}
          alt={active.alt || productName}
          fill
          priority
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-cover"
        />
      </div>

      {safeImages.length > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {safeImages.map((img, idx) => (
            <button
              key={`${img.url}-${idx}`}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={`relative aspect-square overflow-hidden rounded-xl border-2 bg-white transition-all ${
                idx === selectedIndex
                  ? "border-emerald-600 ring-2 ring-emerald-200"
                  : "border-slate-200 opacity-80 hover:opacity-100"
              }`}
            >
              <Image
                src={img.url}
                alt={img.alt || `${productName} ${idx + 1}`}
                fill
                sizes="120px"
                loading="lazy"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
