"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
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
  const [mainLoaded, setMainLoaded] = useState(false);
  // Controls sequential thumbnail loading: 0 = waiting for main image, 1 = thumb 0, 2 = thumb 1...
  const [unlockedThumbCount, setUnlockedThumbCount] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [panOrigin, setPanOrigin] = useState({ x: 50, y: 50 });

  const active = safeImages[selectedIndex] || safeImages[0];

  // Safety fallback so a slow/blocked thumbnail never stalls subsequent ones
  useEffect(() => {
    if (!mainLoaded || unlockedThumbCount >= safeImages.length) return;
    const timer = setTimeout(() => {
      setUnlockedThumbCount((c) => Math.min(safeImages.length, c + 1));
    }, 1200);
    return () => clearTimeout(timer);
  }, [mainLoaded, unlockedThumbCount, safeImages.length]);

  const unlockNextThumb = useCallback(
    (idx: number) => {
      setUnlockedThumbCount((prev) =>
        Math.min(safeImages.length, Math.max(prev, idx + 2))
      );
    },
    [safeImages.length]
  );

  const showPrev = useCallback(() => {
    setIsZoomed(false);
    setMainLoaded(false);
    setSelectedIndex((prev) =>
      prev === 0 ? safeImages.length - 1 : prev - 1
    );
  }, [safeImages.length]);

  const showNext = useCallback(() => {
    setIsZoomed(false);
    setMainLoaded(false);
    setSelectedIndex((prev) =>
      prev === safeImages.length - 1 ? 0 : prev + 1
    );
  }, [safeImages.length]);

  useEffect(() => {
    if (!lightboxOpen) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setLightboxOpen(false);
        setIsZoomed(false);
      } else if (e.key === "ArrowLeft") {
        showPrev();
      } else if (e.key === "ArrowRight") {
        showNext();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, showPrev, showNext]);

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!isZoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(
      0,
      Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)
    );
    const y = Math.max(
      0,
      Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)
    );
    setPanOrigin({ x, y });
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => {
          setIsZoomed(false);
          setLightboxOpen(true);
        }}
        className="group relative aspect-square w-full overflow-hidden rounded-2xl border border-slate-200 bg-white cursor-zoom-in"
        aria-label={`View full ${productName} image`}
      >
        {!mainLoaded && (
          <div className="absolute inset-0 animate-pulse bg-slate-100" />
        )}
        <Image
          src={active.url}
          alt={active.alt || productName}
          fill
          priority
          quality={75}
          sizes="(max-width: 768px) 100vw, 45vw"
          onLoad={() => {
            setMainLoaded(true);
            setUnlockedThumbCount((c) => Math.max(c, 1));
          }}
          onError={() => {
            setMainLoaded(true);
            setUnlockedThumbCount((c) => Math.max(c, 1));
          }}
          className={`object-contain p-3 transition-all duration-300 group-hover:scale-[1.02] ${
            mainLoaded ? "opacity-100" : "opacity-0"
          }`}
        />
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1 text-xs font-medium text-slate-700 shadow-sm">
          <ZoomIn className="h-3.5 w-3.5" />
          <span>Zoom</span>
        </span>
      </button>

      {safeImages.length > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {safeImages.map((img, idx) => {
            const canLoadThumb =
              idx === selectedIndex || idx < unlockedThumbCount;
            return (
              <button
                key={`${img.url}-${idx}`}
                type="button"
                onClick={() => {
                  if (idx !== selectedIndex) {
                    setMainLoaded(false);
                    setSelectedIndex(idx);
                    setUnlockedThumbCount((c) => Math.max(c, idx + 1));
                  }
                }}
                className={`relative aspect-square overflow-hidden rounded-xl border-2 bg-white transition-all ${
                  idx === selectedIndex
                    ? "border-rose-600 ring-2 ring-rose-100"
                    : "border-slate-200 opacity-80 hover:opacity-100"
                }`}
              >
                {canLoadThumb ? (
                  <Image
                    src={img.url}
                    alt={img.alt || `${productName} ${idx + 1}`}
                    fill
                    quality={60}
                    sizes="90px"
                    loading="lazy"
                    onLoad={() => unlockNextThumb(idx)}
                    onError={() => unlockNextThumb(idx)}
                    className="object-contain p-1"
                  />
                ) : (
                  <div className="h-full w-full animate-pulse bg-slate-100" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-6"
          onClick={() => {
            setLightboxOpen(false);
            setIsZoomed(false);
          }}
        >
          <div
            className="relative flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-3 py-2.5 sm:px-4">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {safeImages.map((img, idx) => (
                  <button
                    key={`lb-${img.url}-${idx}`}
                    type="button"
                    onClick={() => {
                      setIsZoomed(false);
                      setSelectedIndex(idx);
                    }}
                    className={`relative h-9 w-9 shrink-0 overflow-hidden rounded border bg-white ${
                      idx === selectedIndex
                        ? "border-2 border-slate-900"
                        : "border-slate-200 opacity-70 hover:opacity-100"
                    }`}
                  >
                    <Image
                      src={img.url}
                      alt={img.alt || `${productName} ${idx + 1}`}
                      fill
                      quality={60}
                      sizes="36px"
                      className="object-contain p-0.5"
                    />
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsZoomed((z) => !z)}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  aria-label={isZoomed ? "Zoom out" : "Zoom in"}
                >
                  {isZoomed ? (
                    <>
                      <ZoomOut className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Reset</span>
                    </>
                  ) : (
                    <>
                      <ZoomIn className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Zoom</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLightboxOpen(false);
                    setIsZoomed(false);
                  }}
                  className="rounded border border-slate-300 p-1 text-slate-700 hover:bg-slate-100"
                  aria-label="Close image preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="relative flex-1 overflow-hidden bg-white select-none">
              {safeImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={showPrev}
                    className="absolute left-2 sm:left-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/90 p-2 text-slate-700 shadow border border-slate-200 hover:bg-white"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={showNext}
                    className="absolute right-2 sm:right-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/90 p-2 text-slate-700 shadow border border-slate-200 hover:bg-white"
                    aria-label="Next image"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}

              <div
                onClick={() => setIsZoomed((z) => !z)}
                onMouseMove={handleMouseMove}
                className={`relative h-full w-full ${
                  isZoomed ? "cursor-zoom-out" : "cursor-zoom-in"
                }`}
              >
                <Image
                  src={active.url}
                  alt={active.alt || productName}
                  fill
                  sizes="90vw"
                  quality={85}
                  style={
                    isZoomed
                      ? {
                          transformOrigin: `${panOrigin.x}% ${panOrigin.y}%`,
                          transform: "scale(2)",
                        }
                      : undefined
                  }
                  className="object-contain p-4 sm:p-8 transition-transform duration-150"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
