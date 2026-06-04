import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IPlanMembership extends Document {
  user: mongoose.Types.ObjectId;
  plan: mongoose.Types.ObjectId;
  group?: mongoose.Types.ObjectId | null;
  status: 'pending' | 'active' | 'cancelled';
  notificationStatus: 'pending' | 'notified' | 'payment_pending' | 'completed';
  notifiedAt?: Date;
  paymentUrl?: string;
  paymentStatus: 'created' | 'pending' | 'paid' | 'failed';
  paymentOrderId?: string | null;
  paymentId?: string | null;
  paymentSignature?: string | null;
  paymentAmount?: number | null;
  paymentCurrency?: string | null;
  paymentAttempts: number;
  paidAt?: Date | null;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PlanMembershipSchema: Schema<IPlanMembership> = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
      index: true,
    },
    plan: {
      type: Schema.Types.ObjectId,
      ref: 'Plan',
      required: [true, 'Plan is required'],
      index: true,
    },
    group: {
      type: Schema.Types.ObjectId,
      ref: 'Group',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'cancelled'],
      default: 'pending',
      required: true,
    },
    notificationStatus: {
      type: String,
      enum: ['pending', 'notified', 'payment_pending', 'completed'],
      default: 'pending',
      required: true,
    },
    notifiedAt: {
      type: Date,
      default: null,
    },
    paymentUrl: {
      type: String,
      default: null,
    },
    paymentStatus: {
      type: String,
      enum: ['created', 'pending', 'paid', 'failed'],
      default: 'pending',
    },
    paymentOrderId: {
      type: String,
      default: null,
      index: true,
    },
    paymentId: {
      type: String,
      default: null,
      index: true,
    },
    paymentSignature: {
      type: String,
      default: null,
    },
    paymentAmount: {
      type: Number,
      default: null,
    },
    paymentCurrency: {
      type: String,
      default: 'INR',
    },
    paymentAttempts: {
      type: Number,
      default: 0,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to ensure a user can only join a plan once
PlanMembershipSchema.index({ user: 1, plan: 1 }, { unique: true });

// Prevent model recompilation in development
const PlanMembership: Model<IPlanMembership> =
  mongoose.models.PlanMembership || mongoose.model<IPlanMembership>('PlanMembership', PlanMembershipSchema);

export default PlanMembership;

