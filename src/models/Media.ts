import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IMedia extends Document {
  filename: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  size: number;
  data: Buffer;
  uploadedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const MediaSchema = new Schema<IMedia>(
  {
    filename: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    mimeType: {
      type: String,
      enum: ["image/jpeg", "image/png", "image/webp"],
      required: true,
    },
    size: {
      type: Number,
      required: true,
      min: 1,
      max: 4 * 1024 * 1024,
    },
    data: {
      type: Buffer,
      required: true,
    },
    uploadedBy: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Media: Model<IMedia> =
  mongoose.models.Media || mongoose.model<IMedia>("Media", MediaSchema);
