"use client";

import { useEffect, useRef } from "react";
import { FB_PIXEL_ID, trackEvent } from "@/lib/fpixel";

const PURCHASED_ORDERS_KEY = "grabio_pixel_purchased_orders";

export function PurchaseTracker({
  orderId,
  amount,
  contentIds,
  numItems,
}: {
  orderId: string;
  amount: number;
  contentIds?: string[];
  numItems?: number;
}) {
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current || !orderId || !FB_PIXEL_ID) return;
    fired.current = true;

    try {
      const raw = localStorage.getItem(PURCHASED_ORDERS_KEY);
      const list: string[] = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list) && list.includes(orderId)) {
        return;
      }
      const next = [orderId, ...(Array.isArray(list) ? list : [])].slice(0, 30);
      localStorage.setItem(PURCHASED_ORDERS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors and still fire once via ref
    }

    trackEvent("Purchase", {
      value: amount,
      currency: "INR",
      order_id: orderId,
      content_type: "product",
      ...(contentIds && contentIds.length > 0 ? { content_ids: contentIds } : {}),
      ...(typeof numItems === "number" ? { num_items: numItems } : {}),
    });
  }, [orderId, amount, contentIds, numItems]);

  return null;
}
