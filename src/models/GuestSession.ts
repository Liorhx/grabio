import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ISavedGuestAddress {
  addressId: string;
  fullName: string;
  phone: string;
  pincode: string;
  state: string;
  city: string;
  houseNumber: string;
  street: string;
  landmark?: string;
  deliveryInstructions?: string;
  createdAt: Date;
}

export interface IGuestSession extends Document {
  guestId: string;
  tokenHash: string;
  expiresAt: Date;
  lastSeenAt: Date;
  userAgentHash?: string;
  savedAddresses: ISavedGuestAddress[];
  createdAt: Date;
  updatedAt: Date;
}

const SavedGuestAddressSchema = new Schema<ISavedGuestAddress>(
  {
    addressId: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 15 },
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
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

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
    savedAddresses: {
      type: [SavedGuestAddressSchema],
      default: [],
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
