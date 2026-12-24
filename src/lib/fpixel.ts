const rawPixelId = (process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "").trim();

export const FB_PIXEL_ID = /^\d+$/.test(rawPixelId) ? rawPixelId : "";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

export const pageview = () => {
  if (!FB_PIXEL_ID || typeof window === "undefined") return;
  window.fbq?.("track", "PageView");
};

export const trackEvent = (
  name: string,
  options: Record<string, unknown> = {}
) => {
  if (!FB_PIXEL_ID || typeof window === "undefined") return;
  window.fbq?.("track", name, options);
};
