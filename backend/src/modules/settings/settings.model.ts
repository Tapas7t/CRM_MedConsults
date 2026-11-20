import { Schema, model, Document } from 'mongoose';

export interface ISettings {
  clinicName: string;
  address: string;
  phone: string;
  email: string;
  workingHours: string;
  cancellationWindowHours: number;
  maxBookingDaysAhead: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ISettingsDocument extends ISettings, Document {}

const settingsSchema = new Schema<ISettingsDocument>(
  {
    clinicName: {
      type: String,
      required: true,
      default: 'MedConsults Clinic',
      trim: true,
    },
    address: {
      type: String,
      required: true,
      default: '101, Prestige Medical Centre, Turner Road, Bandra West, Mumbai 400050',
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      default: '+91 98201 22334',
      trim: true,
    },
    email: {
      type: String,
      required: true,
      default: 'contact@medconsults.example',
      trim: true,
      lowercase: true,
    },
    workingHours: {
      type: String,
      required: true,
      default: 'Monday - Saturday: 09:00 AM - 08:00 PM, Sunday: Closed',
      trim: true,
    },
    cancellationWindowHours: {
      type: Number,
      required: true,
      default: 2,
      min: 0,
      max: 48,
    },
    maxBookingDaysAhead: {
      type: Number,
      required: true,
      default: 30,
      min: 1,
      max: 90,
    },
  },
  {
    timestamps: true,
  }
);

export const Settings = model<ISettingsDocument>('Settings', settingsSchema);
