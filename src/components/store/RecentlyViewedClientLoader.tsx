"use client";

import dynamic from "next/dynamic";

const RecentlyViewedSection = dynamic(
  () =>
    import("@/components/store/RecentlyViewedSection").then(
      (mod) => mod.RecentlyViewedSection
    ),
  { ssr: false }
);

export function RecentlyViewedLoader({ excludeSlug }: { excludeSlug?: string }) {
  return <RecentlyViewedSection excludeSlug={excludeSlug} />;
}
