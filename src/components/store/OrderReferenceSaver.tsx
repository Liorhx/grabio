"use client";

import { useEffect } from "react";

const RECENT_ORDERS_KEY = "grabio_recent_orders";

export function OrderReferenceSaver({ orderNumber }: { orderNumber: string }) {
  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_ORDERS_KEY);
      const list: Array<{ orderNumber: string; placedAt: string }> = raw
        ? JSON.parse(raw)
        : [];
      const filtered = list.filter((o) => o.orderNumber !== orderNumber);
      const updated = [
        { orderNumber, placedAt: new Date().toISOString() },
        ...filtered,
      ].slice(0, 10);
      localStorage.setItem(RECENT_ORDERS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors
    }
  }, [orderNumber]);

  return null;
}
