import mongoose from 'mongoose';
import PlanMembership from '@/models/PlanMembership';
import Plan from '@/models/Plan';
import Group from '@/models/Group';
import { IUser } from '@/models/User';

type ObjectId = mongoose.Types.ObjectId;

export function toObjectId(id: string | ObjectId | null | undefined): ObjectId | null {
  if (!id) {
    return null;
  }

  if (id instanceof mongoose.Types.ObjectId) {
    return id;
  }

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return null;
  }

  return new mongoose.Types.ObjectId(id);
}

export async function recalcPlanMemberCount(planId: string | ObjectId): Promise<number> {
  const objectId = toObjectId(planId);
  if (!objectId) {
    return 0;
  }

  const activeCount = await PlanMembership.countDocuments({
    plan: objectId,
    status: { $ne: 'cancelled' },
  });

  await Plan.findByIdAndUpdate(objectId, { currentMembers: activeCount }).exec();
  return activeCount;
}

interface MembershipStats {
  groupsJoined: number;
  totalSaved: number;
  totalSpent: number;
}

export async function getMembershipStatsForUsers(userIds: ObjectId[]): Promise<Map<string, MembershipStats>> {
  if (userIds.length === 0) {
    return new Map();
  }

  const stats = await PlanMembership.aggregate([
    {
      $match: {
        user: { $in: userIds },
        status: { $ne: 'cancelled' },
      },
    },
    {
      $lookup: {
        from: 'plans',
        localField: 'plan',
        foreignField: '_id',
        as: 'planDoc',
      },
    },
    {
      $unwind: {
        path: '$planDoc',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $group: {
        _id: '$user',
        groupsJoined: { $sum: 1 },
        totalSpent: {
          $sum: {
            $cond: [
              { $eq: ['$paymentStatus', 'paid'] },
              {
                $cond: [
                  { $gt: ['$paymentAmount', 0] },
                  '$paymentAmount',
                  { $ifNull: ['$planDoc.groupPrice', 0] },
                ],
              },
              0,
            ],
          },
        },
        totalSaved: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$paymentStatus', 'paid'] },
                  { $ifNull: ['$planDoc.originalPrice', false] },
                  { $ifNull: ['$planDoc.groupPrice', false] },
                ],
              },
              {
                $max: [
                  {
                    $subtract: ['$planDoc.originalPrice', '$planDoc.groupPrice'],
                  },
                  0,
                ],
              },
              0,
            ],
          },
        },
      },
    },
  ]);

  const result = new Map<string, MembershipStats>();
  for (const item of stats) {
    result.set(String(item._id), {
      groupsJoined: item.groupsJoined ?? 0,
      totalSaved: item.totalSaved ?? 0,
      totalSpent: item.totalSpent ?? 0,
    });
  }

  return result;
}

export function sanitizeUser(user: Partial<IUser> & { _id?: ObjectId }) {
  if (!user) {
    return null;
  }

  return {
    id: user._id ? String(user._id) : undefined,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    image: user.image,
    phone: user.phone,
    phoneVerified: user.phoneVerified,
    bio: user.bio,
    isVerified: user.isVerified,
    banned: user.banned,
    banReason: user.banReason,
    bannedAt: user.bannedAt,
    banHistory: Array.isArray((user as any).banHistory)
      ? (user as any).banHistory.map((entry: any) => ({
          reason: entry.reason,
          createdAt: entry.createdAt,
          read: entry.read ?? false,
          groups: Array.isArray(entry.groups)
            ? entry.groups.map((group: any) => ({
                id: group?.id ? String(group.id) : group?._id ? String(group._id) : undefined,
                name: group?.name ?? 'Group',
              }))
            : [],
        }))
      : [],
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function removeUserFromGroups(userId: ObjectId) {
  await Group.updateMany(
    { 'members.user': userId },
    {
      $pull: {
        members: { user: userId },
      },
    },
  );

  await PlanMembership.updateMany(
    { user: userId },
    {
      $set: { group: null },
    },
  );
}

export async function ensureGroupMembershipEntry(groupId: ObjectId, membershipId: ObjectId) {
  const membership = await PlanMembership.findById(membershipId).populate<{ user: IUser }>('user').lean();
  if (!membership) {
    throw new Error('Membership not found');
  }

  const user = membership.user as unknown as IUser;
  if (!user) {
    throw new Error('Membership user record missing');
  }

  const memberDoc = {
    user: membership.user as unknown as ObjectId,
    name: user.name || user.username,
    email: user.email || '',
    membership: membership._id,
    status: membership.status,
    notificationStatus: membership.notificationStatus,
    paymentStatus: membership.paymentStatus,
    joinedAt: membership.joinedAt || new Date(),
    notifiedAt: membership.notifiedAt ?? null,
    paymentUrl: membership.paymentUrl ?? null,
    paidAt: membership.paidAt ?? null,
  };

  await Group.updateOne(
    { _id: groupId, 'members.membership': { $ne: membership._id } },
    { $push: { members: memberDoc } },
  );

  await Group.updateOne(
    { _id: groupId, 'members.membership': membership._id },
    {
      $set: {
        'members.$.status': membership.status,
        'members.$.notificationStatus': membership.notificationStatus,
        'members.$.paymentStatus': membership.paymentStatus,
        'members.$.paymentUrl': membership.paymentUrl ?? null,
        'members.$.paidAt': membership.paidAt ?? null,
      },
    },
  );
}

export async function removeMembershipFromGroup(membershipId: ObjectId) {
  await Group.updateMany(
    { 'members.membership': membershipId },
    {
      $pull: {
        members: { membership: membershipId },
      },
    },
  );
}

export interface BanGroupSummary {
  id: ObjectId;
  name: string;
}

export async function banUserAndRemoveFromGroups(userId: ObjectId): Promise<BanGroupSummary[]> {
  const memberships = await PlanMembership.find({ user: userId }).populate('group').exec();

  if (!memberships.length) {
    return [];
  }

  const planIds = new Set<string>();
  const groupsToRefresh = new Set<string>();
  const banGroups = new Map<string, BanGroupSummary>();

  for (const membership of memberships) {
    planIds.add(String(membership.plan));

    if (membership.group) {
      const groupDoc = membership.group as any;
      const groupId = groupDoc._id as ObjectId;
      groupsToRefresh.add(String(groupId));
      const groupName =
        groupDoc.planSnapshot?.service ||
        groupDoc.planSnapshot?.type ||
        groupDoc.name ||
        'Group';

      if (!banGroups.has(String(groupId))) {
        banGroups.set(String(groupId), { id: groupId, name: groupName });
      }

      await removeMembershipFromGroup(membership._id as ObjectId);
    }

    membership.group = null;
    membership.status = 'cancelled';
    membership.notificationStatus = 'pending';
    if (membership.paymentStatus !== 'paid') {
      membership.paymentStatus = 'failed';
    }
    membership.paymentUrl = null;
    membership.paymentOrderId = null;
    membership.paymentId = null;
    membership.paymentSignature = null;
    membership.notifiedAt = null;
    await membership.save();
  }

  await Promise.all([...planIds].map((planId) => recalcPlanMemberCount(planId)));

  await Promise.all(
    [...groupsToRefresh]
      .map((groupId) => toObjectId(groupId))
      .filter((groupId): groupId is ObjectId => Boolean(groupId))
      .map((groupId) => refreshGroupStatus(groupId)),
  );

  return [...banGroups.values()];
}

export async function refreshGroupStatus(groupId: ObjectId) {
  const group = await Group.findById(groupId).lean();
  if (!group) {
    return null;
  }

  if (group.status === 'active' || group.status === 'completed' || group.status === 'cancelled') {
    return group.status;
  }

  const members = group.members ?? [];
  const maxMembers = group.planSnapshot?.maxMembers ?? 0;
  const paidMembers = members.filter((member) => member.paymentStatus === 'paid').length;
  const filledSlots = members.length;

  let nextStatus = group.status;

  if (maxMembers > 0 && filledSlots >= maxMembers && paidMembers >= maxMembers) {
    nextStatus = 'awaiting_activation';
  } else if (group.status === 'awaiting_activation' && paidMembers < maxMembers) {
    nextStatus = 'pending_payment';
  } else if (group.status !== 'awaiting_activation' && (paidMembers < filledSlots || filledSlots < maxMembers)) {
    nextStatus = 'pending_payment';
  }

  if (nextStatus !== group.status) {
    await Group.findByIdAndUpdate(groupId, { status: nextStatus }).exec();
  }

  return nextStatus;
}


