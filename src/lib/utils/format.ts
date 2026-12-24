import crypto from "crypto";

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function calculateShippingFee(_subtotal: number): number {
  void _subtotal;
  return 0;
}

export function calculateDiscountPercent(
  price: number,
  originalPrice?: number | null
): number {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export function generateOrderNumber(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `GRB-${yyyy}${mm}${dd}-${suffix}`;
}

export const SUPPORT_WHATSAPP_NUMBER = "919044914653";
export const SUPPORT_WHATSAPP_DISPLAY = "+91 9044914653";

export function getWhatsAppSupportUrl(message?: string): string {
  const base = `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function formatDateTimeIN(date: string | Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));
}

export const ESTIMATED_DELIVERY_DAYS = 7;

export function getEstimatedDeliveryDate(
  fromDate: string | Date = new Date()
): string {
  const base = new Date(fromDate);
  const target = new Date(
    base.getTime() + ESTIMATED_DELIVERY_DAYS * 24 * 60 * 60 * 1000
  );
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(target);
}
