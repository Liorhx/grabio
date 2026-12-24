import type { OrderDTO, OrderStatus } from "@/types";
import { getEstimatedDeliveryDate } from "@/lib/utils/format";

export const INVOICE_ELIGIBLE_STATUSES: readonly OrderStatus[] = [
  "Confirmed",
  "Processing",
  "Submitted to Supplier",
  "Shipped",
  "Out for Delivery",
  "Delivered",
  "Returned",
  "Refunded",
];

export function isInvoiceAvailable(status: OrderStatus): boolean {
  return INVOICE_ELIGIBLE_STATUSES.includes(status);
}

function escapePdfText(input: string): string {
  // Strip non-ASCII chars for PDF WinAnsi Helvetica safety and escape parentheses/backslashes
  const ascii = input.replace(/[^\x20-\x7E]/g, " ");
  return ascii
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function formatRs(amount: number): string {
  return `Rs. ${new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Math.round(amount))}`;
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length <= maxChars) {
      current = (current + " " + w).trim();
    } else {
      if (current) lines.push(current);
      current = w.slice(0, maxChars);
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

/**
 * Generates a lightweight, standards-compliant PDF 1.4 invoice buffer
 * with zero external binary dependencies.
 */
export function generateOrderInvoicePdf(order: OrderDTO): Buffer {
  const cmds: string[] = [];

  const textAt = (
    x: number,
    y: number,
    size: number,
    font: "F1" | "F2",
    text: string
  ) => {
    cmds.push(`BT /${font} ${size} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`);
  };

  const line = (x1: number, y1: number, x2: number, y2: number) => {
    cmds.push(`0.75 w 0.85 0.87 0.90 RG ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  // Header
  textAt(50, 785, 22, "F2", "GRABIO");
  textAt(50, 766, 10, "F1", "Order Invoice / Tax Receipt");
  textAt(410, 785, 11, "F2", `Order #${order.orderNumber}`);
  textAt(410, 769, 9, "F1", `Status: ${order.status}`);
  const placedStr = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(order.createdAt));
  textAt(410, 755, 9, "F1", `Date: ${placedStr}`);
  textAt(
    410,
    741,
    9,
    "F1",
    `Est. Delivery: ${getEstimatedDeliveryDate(order.createdAt)}`
  );

  line(50, 728, 545, 728);

  // Customer & Payment Info
  textAt(50, 710, 10, "F2", "DELIVERY ADDRESS");
  textAt(50, 695, 10, "F1", order.shippingAddress.fullName);
  const addrLines = wrapText(
    `${order.shippingAddress.houseNumber}, ${order.shippingAddress.street}${
      order.shippingAddress.landmark
        ? `, Near ${order.shippingAddress.landmark}`
        : ""
    }`,
    52
  );
  let y = 681;
  for (const al of addrLines.slice(0, 2)) {
    textAt(50, y, 9, "F1", al);
    y -= 13;
  }
  textAt(
    50,
    y,
    9,
    "F1",
    `${order.shippingAddress.city}, ${order.shippingAddress.state} - ${order.shippingAddress.pincode}`
  );
  textAt(50, y - 13, 9, "F1", `Mobile: +91 ${order.shippingAddress.phone}`);

  textAt(360, 710, 10, "F2", "PAYMENT DETAILS");
  textAt(360, 695, 9, "F1", `Method: Cash on Delivery (${order.paymentMethod})`);
  textAt(360, 681, 9, "F1", `Payment Status: ${order.paymentStatus}`);
  textAt(360, 667, 9, "F1", "Support: +91 9044914653");

  let tableY = Math.min(y - 36, 632);
  line(50, tableY, 545, tableY);
  tableY -= 16;

  // Table Headers
  textAt(50, tableY, 9, "F2", "ITEM");
  textAt(330, tableY, 9, "F2", "QTY");
  textAt(390, tableY, 9, "F2", "PRICE");
  textAt(475, tableY, 9, "F2", "AMOUNT");
  tableY -= 8;
  line(50, tableY, 545, tableY);
  tableY -= 16;

  // Items
  for (const item of order.items) {
    if (tableY < 140) break;
    const nameLines = wrapText(item.name, 46);
    textAt(50, tableY, 9, "F1", nameLines[0]);
    textAt(335, tableY, 9, "F1", String(item.quantity));
    textAt(390, tableY, 9, "F1", formatRs(item.unitPrice));
    textAt(475, tableY, 9, "F1", formatRs(item.lineTotal));
    tableY -= 13;
    if (nameLines[1]) {
      textAt(50, tableY, 9, "F1", nameLines[1]);
      tableY -= 13;
    }
    textAt(50, tableY, 8, "F1", `SKU: ${item.sku}`);
    tableY -= 14;
  }

  line(50, tableY, 545, tableY);
  tableY -= 18;

  // Summary
  textAt(375, tableY, 10, "F1", "Item total:");
  textAt(475, tableY, 10, "F1", formatRs(order.subtotal));
  tableY -= 16;

  textAt(375, tableY, 10, "F1", "Delivery:");
  textAt(475, tableY, 10, "F2", "FREE");
  tableY -= 16;

  if (order.totalSavings > 0) {
    textAt(375, tableY, 10, "F1", "Total saved:");
    textAt(475, tableY, 10, "F1", formatRs(order.totalSavings));
    tableY -= 16;
  }

  line(370, tableY + 6, 545, tableY + 6);
  tableY -= 6;
  textAt(375, tableY, 11, "F2", "Total:");
  textAt(475, tableY, 11, "F2", formatRs(order.totalAmount));

  // Footer
  textAt(
    50,
    55,
    8,
    "F1",
    "Thank you for shopping with GRABIO. For help, contact WhatsApp +91 9044914653."
  );

  const streamContent = cmds.join("\n");
  const streamLen = Buffer.byteLength(streamContent, "utf8");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}
