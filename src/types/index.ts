export const ORDER_STATUSES = [
  "Pending",
  "Confirmed",
  "Processing",
  "Submitted to Supplier",
  "Shipped",
  "Out for Delivery",
  "Delivered",
  "Cancellation Requested",
  "Cancelled",
  "Returned",
  "Refunded",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const CANCELLABLE_BY_CUSTOMER_STATUSES: readonly OrderStatus[] = [
  "Pending",
  "Confirmed",
  "Processing",
];

export const FREE_SHIPPING_THRESHOLD = 0;
export const STANDARD_SHIPPING_FEE = 0;
export const GUEST_SESSION_TTL_DAYS = 90;
export const GUEST_SESSION_TTL_SECONDS = GUEST_SESSION_TTL_DAYS * 24 * 60 * 60;

export type AdminRole = "super_admin" | "admin" | "manager";

export interface ProductImage {
  url: string;
  alt: string;
  isPrimary?: boolean;
}

export interface CategoryDTO {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  isActive: boolean;
  sortOrder: number;
}

export interface ProductDTO {
  _id: string;
  name: string;
  slug: string;
  sku: string;
  description: string;
  shortDescription?: string;
  price: number;
  originalPrice?: number;
  discountPercent: number;
  stock: number;
  category: CategoryDTO | string;
  images: ProductImage[];
  isPublished: boolean;
  isActive: boolean;
  isFeatured: boolean;
  soldCount: number;
  tags: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItemClient {
  productId: string;
  slug: string;
  name: string;
  sku: string;
  image: string;
  price: number;
  originalPrice?: number;
  stock: number;
  quantity: number;
  isAvailable: boolean;
}

export interface CartSummaryDTO {
  items: CartItemClient[];
  itemCount: number;
  subtotal: number;
  totalSavings: number;
  shippingFee: number;
  totalAmount: number;
  freeShippingRemaining: number;
  hasUnavailableItems: boolean;
}

export interface OrderItemDTO {
  productId: string;
  name: string;
  sku: string;
  image: string;
  unitPrice: number;
  originalPrice?: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderStatusHistoryDTO {
  previousStatus: OrderStatus | null;
  newStatus: OrderStatus;
  changedAt: string;
  changedBy: string;
  notes?: string;
}

export interface ShippingAddressDTO {
  fullName: string;
  phone: string;
  pincode: string;
  state: string;
  city: string;
  houseNumber: string;
  street: string;
  landmark?: string;
  deliveryInstructions?: string;
}

export interface SavedAddressDTO extends ShippingAddressDTO {
  addressId: string;
  createdAt?: string;
}

export interface ShipmentDTO {
  courierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  shippedAt?: string;
}

export interface OrderDTO {
  _id: string;
  orderNumber: string;
  items: OrderItemDTO[];
  subtotal: number;
  totalSavings: number;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: "COD";
  paymentStatus: "Pending" | "Paid" | "Refunded";
  status: OrderStatus;
  statusHistory: OrderStatusHistoryDTO[];
  shippingAddress: ShippingAddressDTO;
  shipment?: ShipmentDTO;
  cancellation?: {
    requestedAt?: string;
    reason?: string;
    resolution?: "Pending" | "Approved" | "Rejected";
    resolvedAt?: string;
    adminNotes?: string;
  };
  refund?: {
    status?: "None" | "Initiated" | "Completed";
    reference?: string;
    amount?: number;
    refundedAt?: string;
  };
  createdAt: string;
  updatedAt: string;
}
