import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IGuestSession extends Document {
  guestId: string;
  tokenHash: string;
  expiresAt: Date;
  lastSeenAt: Date;
  userAgentHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const GuestSessionSchema = new Schema<IGuestSession>(
  {
    guestId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    lastSeenAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    userAgentHash: {
      type: String,
      required: false,
    },
  },
  {
    timestamps: true,
  }
);

// MongoDB TTL index removes expired guest sessions automatically without touching Orders.
GuestSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const GuestSession: Model<IGuestSession> =
  mongoose.models.GuestSession ||
  mongoose.model<IGuestSession>("GuestSession", GuestSessionSchema);
