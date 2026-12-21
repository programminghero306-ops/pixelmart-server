import { Schema, model, Types, type Model } from 'mongoose';

export type ProductStatus = 'pending' | 'approved' | 'rejected' | 'archived';

export interface IProduct {
  sellerId: string;
  name: string;
  slug: string;
  category: Types.ObjectId;
  shortDescription: string;
  fullDescription: string;
  thumbnail: string;
  previewImages: string[];
  fileKey: string;
  fileType: string;
  fileSize: number;
  regularPrice: number;
  discountPrice?: number;
  tags: string[];
  status: ProductStatus;
  rejectionReason?: string;
  totalSales: number;
  averageRating: number;
  ratingCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export type ProductModel = Model<IProduct>;

const productSchema = new Schema<IProduct, ProductModel>(
  {
    sellerId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    shortDescription: { type: String, required: true, trim: true },
    fullDescription: { type: String, required: true },
    thumbnail: { type: String, required: true },
    previewImages: { type: [String], default: [] },
    fileKey: { type: String, required: true, select: false },
    fileType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    regularPrice: { type: Number, required: true },
    discountPrice: { type: Number },
    tags: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'archived'],
      default: 'pending',
    },
    rejectionReason: { type: String },
    totalSales: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

function removePrivateFields(_doc: unknown, ret: any): any {
  delete ret.fileKey;
  delete ret.__v;
  return ret;
}

productSchema.set('toJSON', { transform: removePrivateFields });
productSchema.set('toObject', { transform: removePrivateFields });

productSchema.index({ status: 1 });
productSchema.index({ category: 1 });
productSchema.index({ totalSales: 1 });
productSchema.index({ averageRating: 1 });
productSchema.index({ regularPrice: 1 });
productSchema.index({ name: 'text', shortDescription: 'text', tags: 'text' });

export const Product = model<IProduct, ProductModel>('Product', productSchema);
