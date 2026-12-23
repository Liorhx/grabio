import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { ORDER_STATUSES, type OrderStatus } from "@/types";

export interface IOrderItemSnapshot {
  productId: Types.ObjectId;
  name: string;
  sku: string;
  image: string;
  unitPrice: number;
  originalPrice?: number;
  quantity: number;
  lineTotal: number;
}

export interface IOrderStatusHistory {
  previousStatus: OrderStatus | null;
  newStatus: OrderStatus;
  changedAt: Date;
  changedBy: string;
  notes?: string;
}

export interface IOrderInternalNote {
  note: string;
  author: string;
  createdAt: Date;
}

export interface IOrder extends Document {
  orderNumber: string;
  guestId: string;
  idempotencyKey?: string;
  items: IOrderItemSnapshot[];
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: "COD";
  paymentStatus: "Pending" | "Paid" | "Refunded";
  status: OrderStatus;
  statusHistory: IOrderStatusHistory[];
  shippingAddress: {
    fullName: string;
    phone: string;
    phoneHash: string;
    pincode: string;
    state: string;
    city: string;
    houseNumber: string;
    street: string;
    landmark?: string;
    deliveryInstructions?: string;
  };
  shipment?: {
    courierName?: string;
    trackingNumber?: string;
    trackingUrl?: string;
    shippedAt?: Date;
  };
  cancellation?: {
    requestedAt?: Date;
    reason?: string;
    resolution?: "Pending" | "Approved" | "Rejected";
    resolvedBy?: string;
    resolvedAt?: Date;
    adminNotes?: string;
  };
  refund?: {
    status?: "None" | "Initiated" | "Completed";
    reference?: string;
    amount?: number;
    refundedAt?: Date;
  };
  internalNotes: IOrderInternalNote[];
  createdAt: Date;
  updatedAt: Date;
}

const OrderItemSnapshotSchema = new Schema<IOrderItemSnapshot>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, trim: true },
    image: { type: String, default: "" },
    unitPrice: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const OrderStatusHistorySchema = new Schema<IOrderStatusHistory>(
  {
    previousStatus: {
      type: String,
      enum: [...ORDER_STATUSES, null],
      default: null,
    },
    newStatus: {
      type: String,
      enum: ORDER_STATUSES,
      required: true,
    },
    changedAt: { type: Date, required: true, default: Date.now },
    changedBy: { type: String, required: true, trim: true },
    notes: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const OrderInternalNoteSchema = new Schema<IOrderInternalNote>(
  {
    note: { type: String, required: true, trim: true, maxlength: 1000 },
    author: { type: String, required: true, trim: true },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false }
);

const OrderSchema = new Schema<IOrder>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    guestId: {
      type: String,
      required: true,
      index: true,
    },
    idempotencyKey: {
      type: String,
      sparse: true,
      unique: true,
    },
    items: {
      type: [OrderItemSnapshotSchema],
      required: true,
      validate: {
        validator: (items: IOrderItemSnapshot[]) => items.length > 0,
        message: "Order must include at least one item",
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ["COD"],
      default: "COD",
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ["Pending", "Paid", "Refunded"],
      default: "Pending",
      required: true,
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "Pending",
      required: true,
      index: true,
    },
    statusHistory: {
      type: [OrderStatusHistorySchema],
      default: [],
    },
    shippingAddress: {
      fullName: { type: String, required: true, trim: true, maxlength: 100 },
      phone: { type: String, required: true, trim: true, maxlength: 15 },
      phoneHash: { type: String, required: true, index: true },
      pincode: { type: String, required: true, trim: true, maxlength: 10 },
      state: { type: String, required: true, trim: true, maxlength: 80 },
      city: { type: String, required: true, trim: true, maxlength: 80 },
      houseNumber: { type: String, required: true, trim: true, maxlength: 160 },
      street: { type: String, required: true, trim: true, maxlength: 200 },
      landmark: { type: String, trim: true, maxlength: 160, default: "" },
      deliveryInstructions: {
        type: String,
        trim: true,
        maxlength: 300,
        default: "",
      },
    },
    shipment: {
      courierName: { type: String, trim: true, maxlength: 100 },
      trackingNumber: { type: String, trim: true, maxlength: 100 },
      trackingUrl: { type: String, trim: true, maxlength: 500 },
      shippedAt: { type: Date },
    },
    cancellation: {
      requestedAt: { type: Date },
      reason: { type: String, trim: true, maxlength: 400 },
      resolution: {
        type: String,
        enum: ["Pending", "Approved", "Rejected"],
      },
      resolvedBy: { type: String, trim: true },
      resolvedAt: { type: Date },
      adminNotes: { type: String, trim: true, maxlength: 400 },
    },
    refund: {
      status: {
        type: String,
        enum: ["None", "Initiated", "Completed"],
        default: "None",
      },
      reference: { type: String, trim: true, maxlength: 120 },
      amount: { type: Number, min: 0 },
      refundedAt: { type: Date },
    },
    internalNotes: {
      type: [OrderInternalNoteSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Orders must remain permanently even after GuestSession TTL expires.
OrderSchema.index({ guestId: 1, createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ "shippingAddress.phone": 1 });
OrderSchema.index({ "shippingAddress.fullName": 1 });

export const Order: Model<IOrder> =
  mongoose.models.Order || mongoose.model<IOrder>("Order", OrderSchema);
