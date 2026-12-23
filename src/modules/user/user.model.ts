import { Schema, model, type Model } from 'mongoose';

export type UserRole = 'admin' | 'seller' | 'buyer';
export type UserStatus = 'active' | 'blocked';
export type SellerApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface ISellerApplication {
  storeName: string;
  storeDescription: string;
  status: SellerApplicationStatus;
  appliedAt: Date;
}

export interface IUser {
  id?: string;
  name: string;
  email: string;
  image?: string;
  role: UserRole;
  status?: UserStatus;
  sellerApplication?: ISellerApplication;
  wishlist?: string[];
  usedCouponCodes?: string[];
  createdAt?: Date;
  updatedAt?: Date;
}

export type UserModel = Model<IUser>;

const sellerApplicationSchema = new Schema<ISellerApplication>(
  {
    storeName: { type: String, required: true },
    storeDescription: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      required: true,
    },
    appliedAt: { type: Date, required: true },
  },
  { _id: false },
);

const userSchema = new Schema<IUser, UserModel>(
  {
    id: { type: String },
    name: { type: String },
    email: { type: String },
    image: { type: String },
    role: { type: String, enum: ['admin', 'seller', 'buyer'] },
    status: { type: String, enum: ['active', 'blocked'] },
    sellerApplication: { type: sellerApplicationSchema },
    wishlist: { type: [String], default: undefined },
    usedCouponCodes: { type: [String], default: undefined },
  },
  {
    // Better Auth owns this collection; keep schema minimal and non-destructive.
    collection: 'user',
    strict: false,
    timestamps: false,
  },
);

export const User = model<IUser, UserModel>('User', userSchema);
