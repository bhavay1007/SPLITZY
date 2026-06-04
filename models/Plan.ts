import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IPlan extends Document {
  service: string;
  type: string;
  originalPrice: number;
  groupPrice: number;
  maxMembers: number;
  currentMembers: number;
  timeLeft: string;
  savings: string;
  logo: string;
  color: string;
  bgColor: string;
  textColor: string;
  borderColor: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PlanSchema: Schema<IPlan> = new Schema(
  {
    service: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      maxlength: [100, 'Service name cannot exceed 100 characters'],
    },
    type: {
      type: String,
      required: [true, 'Plan type is required'],
      trim: true,
      maxlength: [50, 'Plan type cannot exceed 50 characters'],
    },
    originalPrice: {
      type: Number,
      required: [true, 'Original price is required'],
      min: [0, 'Original price must be positive'],
    },
    groupPrice: {
      type: Number,
      required: [true, 'Group price is required'],
      min: [0, 'Group price must be positive'],
    },
    maxMembers: {
      type: Number,
      required: [true, 'Max members is required'],
      min: [1, 'Max members must be at least 1'],
    },
    currentMembers: {
      type: Number,
      required: [true, 'Current members is required'],
      min: [0, 'Current members cannot be negative'],
      default: 0,
    },
    timeLeft: {
      type: String,
      required: [true, 'Time left is required'],
      trim: true,
    },
    savings: {
      type: String,
      required: [true, 'Savings is required'],
      trim: true,
    },
    logo: {
      type: String,
      required: [true, 'Logo path is required'],
      trim: true,
    },
    color: {
      type: String,
      required: [true, 'Color is required'],
      trim: true,
    },
    bgColor: {
      type: String,
      required: [true, 'Background color is required'],
      trim: true,
    },
    textColor: {
      type: String,
      required: [true, 'Text color is required'],
      trim: true,
    },
    borderColor: {
      type: String,
      required: [true, 'Border color is required'],
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent model recompilation in development
const Plan: Model<IPlan> =
  mongoose.models.Plan || mongoose.model<IPlan>('Plan', PlanSchema);

export default Plan;

