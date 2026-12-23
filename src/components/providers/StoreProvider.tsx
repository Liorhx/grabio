"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { type CartSummaryDTO } from "@/types";

const CART_CACHE_KEY = "grabio_cart_cache";

const EMPTY_CART: CartSummaryDTO = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  totalSavings: 0,
  shippingFee: 0,
  totalAmount: 0,
  freeShippingRemaining: 0,
  hasUnavailableItems: false,
};

interface StoreContextValue {
  cart: CartSummaryDTO;
  isCartLoading: boolean;
  sessionReady: boolean;
  refreshCart: () => Promise<void>;
  addToCart: (
    productId: string,
    quantity?: number
  ) => Promise<{ ok: boolean; error?: string }>;
  updateQuantity: (
    productId: string,
    quantity: number
  ) => Promise<{ ok: boolean; error?: string }>;
  clearCart: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function saveNonSensitiveCartCache(cart: CartSummaryDTO) {
  try {
    localStorage.setItem(
      CART_CACHE_KEY,
      JSON.stringify({
        itemCount: cart.itemCount,
        subtotal: cart.subtotal,
        updatedAt: Date.now(),
      })
    );
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartSummaryDTO>(EMPTY_CART);
  const [isCartLoading, setIsCartLoading] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { cart?: CartSummaryDTO };
        if (data.cart) {
          setCart(data.cart);
          saveNonSensitiveCartCache(data.cart);
        }
      }
    } catch {
      // Keep current state on transient network failure
    } finally {
      setIsCartLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      // Hydrate non-sensitive count hint from localStorage asynchronously
      await Promise.resolve();
      if (!active) return;

      try {
        const cachedRaw = localStorage.getItem(CART_CACHE_KEY);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as {
            itemCount?: number;
            subtotal?: number;
          };
          if (typeof cached.itemCount === "number" && cached.itemCount > 0) {
            setCart((prev) => ({
              ...prev,
              itemCount: cached.itemCount ?? 0,
              subtotal: cached.subtotal ?? 0,
            }));
          }
        }
      } catch {
        // Ignore invalid localStorage
      }

      try {
        const res = await fetch("/api/session", {
          method: "POST",
          cache: "no-store",
        });
        if (res.ok && active) {
          const data = (await res.json()) as { cart?: CartSummaryDTO };
          if (data.cart) {
            setCart(data.cart);
            saveNonSensitiveCartCache(data.cart);
          }
        } else if (active) {
          await refreshCart();
        }
      } catch {
        if (active) await refreshCart();
      } finally {
        if (active) {
          setSessionReady(true);
          setIsCartLoading(false);
        }
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [refreshCart]);

  const addToCart = useCallback(async (productId: string, quantity = 1) => {
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, quantity }),
      });
      const data = (await res.json()) as {
        cart?: CartSummaryDTO;
        error?: string;
      };
      if (!res.ok) {
        return { ok: false, error: data.error || "Unable to add to cart" };
      }
      if (data.cart) {
        setCart(data.cart);
        saveNonSensitiveCartCache(data.cart);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error. Please try again." };
    }
  }, []);

  const updateQuantity = useCallback(
    async (productId: string, quantity: number) => {
      try {
        const res = await fetch("/api/cart", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId, quantity }),
        });
        const data = (await res.json()) as {
          cart?: CartSummaryDTO;
          error?: string;
        };
        if (!res.ok) {
          return { ok: false, error: data.error || "Unable to update cart" };
        }
        if (data.cart) {
          setCart(data.cart);
          saveNonSensitiveCartCache(data.cart);
        }
        return { ok: true };
      } catch {
        return { ok: false, error: "Network error. Please try again." };
      }
    },
    []
  );

  const clearCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { method: "DELETE" });
      if (res.ok) {
        setCart(EMPTY_CART);
        saveNonSensitiveCartCache(EMPTY_CART);
      }
    } catch {
      // Ignore
    }
  }, []);

  return (
    <StoreContext.Provider
      value={{
        cart,
        isCartLoading,
        sessionReady,
        refreshCart,
        addToCart,
        updateQuantity,
        clearCart,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
