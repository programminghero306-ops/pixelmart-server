import { Types } from 'mongoose';
import { AppError } from '../../utils';
import { Order } from '../order/order.model';
import { Product } from '../product/product.model';
import { User } from '../user/user.model';
import { Review } from './review.model';

function toObjectId(value: string, fieldName: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(value)) {
    throw new AppError(400, `Invalid ${fieldName}`);
  }
  return new Types.ObjectId(value);
}

function parsePositiveInt(value: string | undefined, fallback: number, max?: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  const int = Math.floor(parsed);
  return max ? Math.min(int, max) : int;
}

async function recalculateProductRating(productId: Types.ObjectId): Promise<void> {
  const [stats] = await Review.aggregate<{
    averageRating: number;
    ratingCount: number;
  }>([
    { $match: { productId } },
    {
      $group: {
        _id: '$productId',
        averageRating: { $avg: '$rating' },
        ratingCount: { $sum: 1 },
      },
    },
  ]);

  await Product.findByIdAndUpdate(productId, {
    averageRating: stats ? Number(stats.averageRating.toFixed(2)) : 0,
    ratingCount: stats?.ratingCount ?? 0,
  });
}

async function getReviewerNameMap(buyerIds: string[]): Promise<Map<string, string>> {
  const uniqueIds = [...new Set(buyerIds)];
  if (uniqueIds.length === 0) return new Map();

  const users = await User.find({
    $or: [{ id: { $in: uniqueIds } }, { _id: { $in: uniqueIds.filter(Types.ObjectId.isValid) } }],
  })
    .select({ id: 1, name: 1, email: 1 })
    .lean();

  const map = new Map<string, string>();
  for (const user of users as Array<{ _id?: unknown; id?: string; name?: string; email?: string }>) {
    const name = user.name?.trim() || user.email || 'Anonymous';
    if (user.id) map.set(user.id, name);
    if (user._id) map.set(String(user._id), name);
  }
  return map;
}

export async function listProductReviews(productId: string, query: { page?: string; limit?: string }) {
  const productObjectId = toObjectId(productId, 'product id');
  const page = parsePositiveInt(query.page, 1);
  const limit = parsePositiveInt(query.limit, 10, 50);
  const skip = (page - 1) * limit;

  const filter = { productId: productObjectId };
  const [reviews, total] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Review.countDocuments(filter),
  ]);

  const nameMap = await getReviewerNameMap(reviews.map((r) => r.buyerId));
  const data = reviews.map((review) => ({
    _id: review._id,
    productId: review.productId,
    buyerId: review.buyerId,
    reviewerName: nameMap.get(review.buyerId) ?? 'Anonymous',
    rating: review.rating,
    comment: review.comment,
    date: review.createdAt,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  }));

  return {
    data,
    meta: {
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      limit,
    },
  };
}

export async function listFeaturedReviews() {
  const reviews = await Review.find().sort({ createdAt: -1 }).limit(4).populate('productId', 'name').lean();

  return reviews.map((review) => {
    const product = review.productId as unknown as { _id?: Types.ObjectId; name?: string } | null;
    return {
      _id: review._id,
      productId: product?._id ?? review.productId,
      productName: product?.name ?? 'Unknown product',
      rating: review.rating,
      comment: review.comment,
      date: review.createdAt,
      createdAt: review.createdAt,
    };
  });
}

export async function createReview(
  buyerId: string,
  payload: { productId?: string; rating?: number; comment?: string },
) {
  const productId = toObjectId(String(payload.productId ?? ''), 'product id');
  const rating = Number(payload.rating);
  const comment = typeof payload.comment === 'string' ? payload.comment.trim() : '';

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new AppError(400, 'Rating must be an integer between 1 and 5');
  }
  if (!comment) {
    throw new AppError(400, 'Comment is required');
  }

  const product = await Product.findById(productId).select('sellerId status');
  if (!product) {
    throw new AppError(404, 'Product not found');
  }
  if (product.sellerId === buyerId) {
    throw new AppError(403, 'Sellers cannot review their own products');
  }

  const hasPaidOrder = await Order.exists({
    buyerId,
    paymentStatus: 'paid',
    'items.productId': productId,
  });
  if (!hasPaidOrder) {
    throw new AppError(403, 'You can only review products you have purchased with a paid order');
  }

  const existing = await Review.findOne({ productId, buyerId });
  if (existing) {
    throw new AppError(409, 'You have already reviewed this product');
  }

  try {
    const review = await Review.create({ productId, buyerId, rating, comment });
    await recalculateProductRating(productId);
    return review;
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) {
      throw new AppError(409, 'You have already reviewed this product');
    }
    throw error;
  }
}

export async function updateReview(
  reviewId: string,
  buyerId: string,
  payload: { rating?: number; comment?: string },
) {
  const review = await Review.findById(toObjectId(reviewId, 'review id'));
  if (!review) {
    throw new AppError(404, 'Review not found');
  }
  if (review.buyerId !== buyerId) {
    throw new AppError(403, 'You can only update your own review');
  }

  if (payload.rating !== undefined) {
    const rating = Number(payload.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new AppError(400, 'Rating must be an integer between 1 and 5');
    }
    review.rating = rating;
  }

  if (payload.comment !== undefined) {
    const comment = String(payload.comment).trim();
    if (!comment) throw new AppError(400, 'Comment cannot be empty');
    review.comment = comment;
  }

  await review.save();
  await recalculateProductRating(review.productId);
  return review;
}

export async function deleteOwnReview(reviewId: string, buyerId: string) {
  const review = await Review.findById(toObjectId(reviewId, 'review id'));
  if (!review) {
    throw new AppError(404, 'Review not found');
  }
  if (review.buyerId !== buyerId) {
    throw new AppError(403, 'You can only delete your own review');
  }

  const productId = review.productId;
  await review.deleteOne();
  await recalculateProductRating(productId);
}

export async function listMyReviews(buyerId: string) {
  return Review.find({ buyerId }).sort({ createdAt: -1 }).populate('productId', 'name');
}

export async function listSellerProductReviews(
  sellerId: string,
  query: { product?: string; rating?: string; page?: string; limit?: string },
) {
  const productFilter: Record<string, unknown> = { sellerId };
  if (query.product) {
    productFilter._id = toObjectId(query.product, 'product id');
  }

  const ownProducts = await Product.find(productFilter).select('_id name').lean();
  const productIds = ownProducts.map((p) => p._id);
  const productNameMap = new Map(ownProducts.map((p) => [String(p._id), p.name]));

  const reviewFilter: Record<string, unknown> = { productId: { $in: productIds } };
  if (query.rating !== undefined) {
    const rating = Number(query.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new AppError(400, 'rating must be an integer between 1 and 5');
    }
    reviewFilter.rating = rating;
  }

  const page = parsePositiveInt(query.page, 1);
  const limit = parsePositiveInt(query.limit, 10, 50);
  const skip = (page - 1) * limit;

  const [reviews, total] = await Promise.all([
    Review.find(reviewFilter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Review.countDocuments(reviewFilter),
  ]);

  const nameMap = await getReviewerNameMap(reviews.map((r) => r.buyerId));
  const data = reviews.map((review) => ({
    _id: review._id,
    productId: review.productId,
    productName: productNameMap.get(String(review.productId)) ?? 'Unknown product',
    buyerId: review.buyerId,
    reviewerName: nameMap.get(review.buyerId) ?? 'Anonymous',
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  }));

  return {
    data,
    meta: {
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      limit,
    },
  };
}

export async function listAdminReviews(query: { page?: string; limit?: string }) {
  const page = parsePositiveInt(query.page, 1);
  const limit = parsePositiveInt(query.limit, 20, 100);
  const skip = (page - 1) * limit;

  const [reviews, total] = await Promise.all([
    Review.find().sort({ createdAt: -1 }).skip(skip).limit(limit).populate('productId', 'name').lean(),
    Review.countDocuments(),
  ]);

  const nameMap = await getReviewerNameMap(reviews.map((r) => r.buyerId));
  const data = reviews.map((review) => {
    const product = review.productId as unknown as { _id?: Types.ObjectId; name?: string } | null;
    return {
      _id: review._id,
      productId: product?._id ?? review.productId,
      productName: product?.name ?? 'Unknown product',
      buyerId: review.buyerId,
      reviewerName: nameMap.get(review.buyerId) ?? 'Anonymous',
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
    };
  });

  return {
    data,
    meta: { total, page, totalPages: Math.max(1, Math.ceil(total / limit)), limit },
  };
}

export async function adminDeleteReview(reviewId: string, moderationReason: unknown) {
  const reason = typeof moderationReason === 'string' ? moderationReason.trim() : '';
  if (!reason) {
    throw new AppError(400, 'moderationReason is required');
  }

  const review = await Review.findById(toObjectId(reviewId, 'review id'));
  if (!review) {
    throw new AppError(404, 'Review not found');
  }

  const productId = review.productId;
  await review.deleteOne();
  await recalculateProductRating(productId);
  return { deletedReviewId: reviewId, moderationReason: reason };
}
