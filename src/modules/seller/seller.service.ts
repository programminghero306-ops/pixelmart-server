import { Types } from 'mongoose';
import { AppError } from '../../utils';
import { User, type ISellerApplication } from '../user/user.model';

type ApplicationDecision = 'approved' | 'rejected';

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

async function findUserById(userId: string) {
  const or: Record<string, unknown>[] = [{ id: userId }];
  if (Types.ObjectId.isValid(userId)) {
    or.push({ _id: new Types.ObjectId(userId) });
  }

  const user = await User.findOne({ $or: or });
  return user;
}

export async function applyForSeller(
  userId: string,
  payload: { storeName?: unknown; storeDescription?: unknown },
) {
  const storeName = asTrimmedString(payload.storeName);
  const storeDescription = asTrimmedString(payload.storeDescription);

  if (!storeName) throw new AppError(400, 'storeName is required');
  if (!storeDescription) throw new AppError(400, 'storeDescription is required');

  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(404, 'User not found');
  }

  const existing = user.sellerApplication as ISellerApplication | undefined;
  if (existing?.status === 'pending') {
    throw new AppError(409, 'You already have a pending seller application');
  }
  if (existing?.status === 'approved' || user.role === 'seller') {
    throw new AppError(409, 'You are already an approved seller');
  }

  user.sellerApplication = {
    storeName,
    storeDescription,
    status: 'pending',
    appliedAt: new Date(),
  };

  await user.save();
  return user.sellerApplication;
}

export async function getMyApplicationStatus(userId: string) {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(404, 'User not found');
  }

  return {
    role: user.role ?? 'buyer',
    sellerApplication: user.sellerApplication ?? null,
  };
}

export async function listSellerApplications() {
  const users = await User.find({ sellerApplication: { $exists: true, $ne: null } })
    .select({ id: 1, name: 1, email: 1, role: 1, status: 1, sellerApplication: 1 })
    .sort({ 'sellerApplication.appliedAt': -1 })
    .lean();

  return users.map((user) => ({
    userId: (user as { id?: string }).id ?? String((user as { _id?: unknown })._id),
    name: (user as { name?: string }).name,
    email: (user as { email?: string }).email,
    role: (user as { role?: string }).role,
    accountStatus: (user as { status?: string }).status,
    sellerApplication: (user as { sellerApplication?: ISellerApplication }).sellerApplication,
  }));
}

export async function reviewSellerApplication(
  userId: string,
  payload: { status?: unknown },
) {
  const status = asTrimmedString(payload.status) as ApplicationDecision;
  if (status !== 'approved' && status !== 'rejected') {
    throw new AppError(400, 'status must be "approved" or "rejected"');
  }

  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(404, 'User not found');
  }

  const application = user.sellerApplication as ISellerApplication | undefined;
  if (!application) {
    throw new AppError(404, 'Seller application not found for this user');
  }

  application.status = status;
  user.sellerApplication = application;

  // Approve sets user role to seller; reject keeps role buyer.
  if (status === 'approved') {
    user.role = 'seller';
  } else {
    user.role = 'buyer';
  }

  await user.save();

  return {
    userId: (user as { id?: string }).id ?? String((user as { _id?: unknown })._id),
    role: user.role,
    sellerApplication: user.sellerApplication,
  };
}
