import { Schema, model, Document, Types } from 'mongoose';

export interface ILeadStage {
  key: string;
  title: string;
  dotColor: string;
  order: number;
  isSystem: boolean;
  isDeleted: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ILeadStageDocument extends ILeadStage, Document<Types.ObjectId> {}

const leadStageSchema = new Schema<ILeadStageDocument>(
  {
    key: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      lowercase: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    dotColor: {
      type: String,
      required: true,
      default: '#3FA396',
      trim: true,
    },
    order: {
      type: Number,
      required: true,
      default: 0,
      index: true,
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

leadStageSchema.index({ isDeleted: 1, order: 1 });

export const LeadStageModel = model<ILeadStageDocument>('LeadStage', leadStageSchema);
