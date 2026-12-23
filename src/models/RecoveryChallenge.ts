import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IRecoveryChallenge extends Document {
  orderNumber: string;
  phoneHash: string;
  otpHash: string;
  attempts: number;
  verifiedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RecoveryChallengeSchema = new Schema<IRecoveryChallenge>(
  {
    orderNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    phoneHash: {
      type: String,
      required: true,
      index: true,
    },
    otpHash: {
      type: String,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    verifiedAt: {
      type: Date,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

RecoveryChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
RecoveryChallengeSchema.index({ orderNumber: 1, phoneHash: 1 });

export const RecoveryChallenge: Model<IRecoveryChallenge> =
  mongoose.models.RecoveryChallenge ||
  mongoose.model<IRecoveryChallenge>("RecoveryChallenge", RecoveryChallengeSchema);
