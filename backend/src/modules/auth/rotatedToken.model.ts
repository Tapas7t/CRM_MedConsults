import { Schema, model, Document, Types } from 'mongoose';

export interface IRotatedRefreshToken {
  userId: Types.ObjectId;
  tokenHash: string;
  newTokenHash?: string;
  createdAt: Date;
}

export interface IRotatedRefreshTokenDocument extends IRotatedRefreshToken, Document<Types.ObjectId> {}

const rotatedRefreshTokenSchema = new Schema<IRotatedRefreshTokenDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    newTokenHash: {
      type: String,
      required: false,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      // Auto-expire after 30 days (matches REFRESH_TOKEN_DAYS)
      expires: 30 * 24 * 60 * 60,
    },
  },
  {
    timestamps: false,
  }
);

export const RotatedRefreshToken = model<IRotatedRefreshTokenDocument>(
  'RotatedRefreshToken',
  rotatedRefreshTokenSchema
);
