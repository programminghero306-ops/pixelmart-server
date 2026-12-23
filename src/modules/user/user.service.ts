import { Types } from 'mongoose';
import { AppError, buildPaginationMeta, parsePositiveInt } from '../../utils';
import { User, type UserRole, type UserStatus } from './user.model';

function userFilter(id: string): Record<string, unknown> {
  const or: Record<string, unknown>[] = [{ id }];
  if (Types.ObjectId.isValid(id)) {
    or.push({ _id: new Types.ObjectId(id) });
  }
  return { $or: or };
}

function toUserView(user: unknown) {
  const maybeDocument = user as { toObject?: () => Record<string, unknown> } | null;
  const record = (maybeDocument?.toObject
    ? maybeDocument.toObject()
    : user) as Record<string, unknown>;

  return {
    userId: record.id ?? String(record._id),
    name: record.name ?? '',
    email: record.email ?? '',
    role: (record.role ?? 'buyer') as UserRole,
    status: (record.status ?? 'active') as UserStatus,
    createdAt: record.createdAt ?? record.created_at ?? null,
  };
}

export async function listAdminUsers(query: { search?: string; page?: string; limit?: string }) {
  const page = parsePositiveInt(query.page, 1);
  const limit = parsePositiveInt(query.limit, 20, 100);
  const skip = (page - 1) * limit;

  const match: Record<string, unknown> = {};
  if (query.search?.trim()) {
    const search = query.search.trim();
    match.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const [result] = await User.aggregate([
    { $match: match },
    {
      $addFields: {
        userIdValue: { $ifNull: ['$id', { $toString: '$_id' }] },
        createdAtValue: { $ifNull: ['$createdAt', '$created_at'] },
      },
    },
    { $sort: { createdAtValue: -1, _id: -1 } },
    {
      $facet: {
        items: [
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              userId: '$userIdValue',
              name: 1,
              email: 1,
              role: { $ifNull: ['$role', 'buyer'] },
              status: { $ifNull: ['$status', 'active'] },
              createdAt: '$createdAtValue',
            },
          },
        ],
        total: [{ $count: 'value' }],
      },
    },
    {
      $project: {
        items: 1,
        total: { $ifNull: [{ $arrayElemAt: ['$total.value', 0] }, 0] },
      },
    },
  ]);

  return {
    data: result?.items ?? [],
    meta: buildPaginationMeta(result?.total ?? 0, page, limit),
  };
}

async function countActiveAdmins(): Promise<number> {
  const [result] = await User.aggregate([
    {
      $match: {
        role: 'admin',
        $or: [{ status: 'active' }, { status: { $exists: false } }, { status: null }],
      },
    },
    { $count: 'value' },
  ]);

  return result?.value ?? 0;
}

export async function changeUserRole(id: string, role: UserRole) {
  const allowed: UserRole[] = ['admin', 'seller', 'buyer'];
  if (!allowed.includes(role)) {
    throw new AppError(400, 'role must be admin, seller, or buyer');
  }

  const user = await User.findOne(userFilter(id));
  if (!user) {
    throw new AppError(404, 'User not found');
  }

  const currentRole = (user.role ?? 'buyer') as UserRole;
  const currentStatus = (user.status ?? 'active') as UserStatus;

  if (currentRole === 'admin' && currentStatus === 'active' && role !== 'admin') {
    if ((await countActiveAdmins()) <= 1) {
      throw new AppError(409, 'Cannot demote the only active admin');
    }
  }

  const updated = await User.findOneAndUpdate(userFilter(id), { $set: { role } }, { returnDocument: 'after' });
  if (!updated) {
    throw new AppError(404, 'User not found');
  }

  return toUserView(updated);
}

export async function setUserStatus(id: string, status: UserStatus) {
  const user = await User.findOne(userFilter(id));
  if (!user) {
    throw new AppError(404, 'User not found');
  }

  const currentRole = (user.role ?? 'buyer') as UserRole;
  const currentStatus = (user.status ?? 'active') as UserStatus;

  if (status === 'blocked' && currentRole === 'admin' && currentStatus === 'active') {
    if ((await countActiveAdmins()) <= 1) {
      throw new AppError(409, 'Cannot block the only active admin');
    }
  }

  const updated = await User.findOneAndUpdate(userFilter(id), { $set: { status } }, { returnDocument: 'after' });
  if (!updated) {
    throw new AppError(404, 'User not found');
  }

  return toUserView(updated);
}

function normalizeWishlist(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)));
}

export async function getUserWishlist(id: string): Promise<string[]> {
  const user = await User.findOne(userFilter(id)).select('wishlist').lean();
  return normalizeWishlist((user as { wishlist?: unknown } | null)?.wishlist);
}

export async function toggleUserWishlist(id: string, productId: string) {
  if (!productId || !Types.ObjectId.isValid(productId)) {
    throw new AppError(400, 'A valid productId is required');
  }

  const updated = await User.findOneAndUpdate(
    userFilter(id),
    [
      {
        $set: {
          wishlist: {
            $cond: [
              { $in: [productId, { $ifNull: ['$wishlist', []] }] },
              {
                $filter: {
                  input: { $ifNull: ['$wishlist', []] },
                  as: 'entry',
                  cond: { $ne: ['$$entry', productId] },
                },
              },
              { $concatArrays: [{ $ifNull: ['$wishlist', []] }, [productId]] },
            ],
          },
        },
      },
    ],
    { returnDocument: 'after', updatePipeline: true },
  );

  if (!updated) {
    throw new AppError(404, 'User not found');
  }

  const wishlist = normalizeWishlist(updated.wishlist);
  return { wishlist, wishlisted: wishlist.includes(productId) };
}

export async function getUserUsedCoupons(id: string): Promise<string[]> {
  const user = await User.findOne(userFilter(id)).select('usedCouponCodes').lean();
  const codes = (user as { usedCouponCodes?: unknown } | null)?.usedCouponCodes;
  if (!Array.isArray(codes)) return [];
  return Array.from(new Set(codes.filter((code): code is string => typeof code === 'string' && code.trim().length > 0)));
}

export async function markCouponUsedForUser(id: string, code: string): Promise<boolean> {
  const updated = await User.findOneAndUpdate(
    { ...userFilter(id), usedCouponCodes: { $ne: code } },
    { $addToSet: { usedCouponCodes: code } },
    { returnDocument: 'after' },
  );
  return Boolean(updated);
}
