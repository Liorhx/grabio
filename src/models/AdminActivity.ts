import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IAdminActivity extends Document {
  adminId?: Types.ObjectId | null;
  adminEmail: string;
  action: string;
  entityType: "Product" | "Category" | "Order" | "Admin" | "Auth";
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AdminActivitySchema = new Schema<IAdminActivity>(
  {
    adminId: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
    adminEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    entityType: {
      type: String,
      enum: ["Product", "Category", "Order", "Admin", "Auth"],
      required: true,
      index: true,
    },
    entityId: {
      type: String,
      trim: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    metadata: {
      type: Schema.Types.Mixed,
    },
    ipAddress: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

AdminActivitySchema.index({ createdAt: -1 });
AdminActivitySchema.index({ entityType: 1, entityId: 1, createdAt: -1 });

export const AdminActivity: Model<IAdminActivity> =
  mongoose.models.AdminActivity ||
  mongoose.model<IAdminActivity>("AdminActivity", AdminActivitySchema);
