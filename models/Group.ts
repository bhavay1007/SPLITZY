import mongoose, { Schema, Document, Model } from 'mongoose';

export type GroupStatus = 'pending_payment' | 'awaiting_activation' | 'active' | 'completed' | 'cancelled';

export interface IGroupMember {
  user: mongoose.Types.ObjectId;
  name: string;
  email: string;
  membership: mongoose.Types.ObjectId;
  status: 'pending' | 'active' | 'cancelled';
  notificationStatus: 'pending' | 'notified' | 'payment_pending' | 'completed';
  paymentStatus: 'pending' | 'created' | 'paid' | 'failed';
  joinedAt: Date;
  notifiedAt?: Date | null;
  paymentUrl?: string | null;
  paidAt?: Date | null;
}

export interface IGroup extends Document {
  plan: mongoose.Types.ObjectId;
  planSnapshot: {
    service: string;
    type: string;
    originalPrice: number;
    groupPrice: number;
    maxMembers: number;
    logo: string;
  };
  status: GroupStatus;
  cycle: number;
  members: IGroupMember[];
  createdAt: Date;
  updatedAt: Date;
}

const GroupMemberSchema = new Schema<IGroupMember>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    membership: {
      type: Schema.Types.ObjectId,
      ref: 'PlanMembership',
      required: true,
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
    paymentStatus: {
      type: String,
      enum: ['pending', 'created', 'paid', 'failed'],
      default: 'pending',
    },
    joinedAt: {
      type: Date,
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
    paidAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const GroupSchema = new Schema<IGroup>(
  {
    plan: {
      type: Schema.Types.ObjectId,
      ref: 'Plan',
      required: true,
    },
    planSnapshot: {
      service: { type: String, required: true },
      type: { type: String, required: true },
      originalPrice: { type: Number, required: true },
      groupPrice: { type: Number, required: true },
      maxMembers: { type: Number, required: true },
      logo: { type: String, required: true },
    },
    status: {
      type: String,
      enum: ['pending_payment', 'awaiting_activation', 'active', 'completed', 'cancelled'],
      default: 'pending_payment',
      required: true,
    },
    cycle: {
      type: Number,
      default: 1,
      min: 1,
    },
    members: {
      type: [GroupMemberSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

GroupSchema.index({ plan: 1, cycle: 1 }, { unique: true });

const Group: Model<IGroup> =
  mongoose.models.Group || mongoose.model<IGroup>('Group', GroupSchema);

export default Group;


