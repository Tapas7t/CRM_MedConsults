import { Schema, model, type Document } from 'mongoose';

export interface ISetupState extends Document {
  key: string;
  claimed: boolean;
  claimedAt?: Date;
}

const setupStateSchema = new Schema<ISetupState>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
    },
    claimed: {
      type: Boolean,
      required: true,
      default: false,
    },
    claimedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

export const SetupState = model<ISetupState>('SetupState', setupStateSchema);
