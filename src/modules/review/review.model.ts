import { Schema, model, Types, type Model } from 'mongoose';

export interface IReview {
  productId: Types.ObjectId;
  buyerId: string;
  rating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
}

export type ReviewModel = Model<IReview>;

const reviewSchema = new Schema<IReview, ReviewModel>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    buyerId: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true },
  },
  { timestamps: true },
);

reviewSchema.index({ productId: 1, buyerId: 1 }, { unique: true });

export const Review = model<IReview, ReviewModel>('Review', reviewSchema);
