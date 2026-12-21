import mongoose, { Types } from 'mongoose';
import { AppError } from '../../utils';
import { Category } from '../category/category.model';
import { Product, type IProduct, type ProductStatus } from './product.model';

type SortKey = 'price-low' | 'price-high' | 'newest' | 'best-selling';

interface ProductListQuery {
  search?: string;
  category?: string;
  minPrice?: string;
  maxPrice?: string;
  rating?: string;
  fileType?: string;
  sort?: string;
  page?: string;
  limit?: string;
}

interface AdminProductListQuery {
  status?: string;
  page?: string;
  limit?: string;
}

function parsePositiveInt(value: string | undefined, fallback: number, max?: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  const int = Math.floor(parsed);
  return max ? Math.min(int, max) : int;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function toObjectId(value: string, fieldName: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(value)) {
    throw new AppError(400, `Invalid ${fieldName}`);
  }
  return new Types.ObjectId(value);
}

function parseNumber(value: unknown, fieldName: string): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) {
    throw new AppError(400, `${fieldName} must be a number`);
  }
  return num;
}

function getSort(sort?: string): Record<string, 1 | -1> {
  const map: Record<SortKey, Record<string, 1 | -1>> = {
    'price-low': { regularPrice: 1, createdAt: -1 },
    'price-high': { regularPrice: -1, createdAt: -1 },
    newest: { createdAt: -1 },
    'best-selling': { totalSales: -1, createdAt: -1 },
  };

  if (!sort) return map.newest;
  if (sort in map) return map[sort as SortKey];
  throw new AppError(400, 'Invalid sort option');
}

async function ensureCategoryExists(categoryId: string): Promise<Types.ObjectId> {
  const objectId = toObjectId(categoryId, 'category');
  const category = await Category.findById(objectId).select('_id');
  if (!category) {
    throw new AppError(404, 'Category not found');
  }
  return objectId;
}

async function getSellerName(sellerId: string): Promise<string | null> {
  const db = mongoose.connection.db;
  if (!db) return null;

  // Better Auth manages the users collection; read-only lookup without defining a model.
  for (const collectionName of ['user', 'users']) {
    try {
      const user = await db.collection(collectionName).findOne(
        { id: sellerId } as Record<string, unknown>,
        { projection: { name: 1, email: 1, _id: 0 } },
      );
      const record = user as Record<string, unknown> | null;
      if (record && typeof record.name === 'string' && record.name.trim()) {
        return record.name;
      }
      if (record && typeof record.email === 'string' && record.email.trim()) {
        return record.email;
      }
    } catch {
      // Try next collection name.
    }
  }

  return null;
}

function pickProductCreatePayload(body: Record<string, unknown>, sellerId: string) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const shortDescription = typeof body.shortDescription === 'string' ? body.shortDescription.trim() : '';
  const fullDescription = typeof body.fullDescription === 'string' ? body.fullDescription.trim() : '';
  const thumbnail = typeof body.thumbnail === 'string' ? body.thumbnail.trim() : '';
  const fileKey = typeof body.fileKey === 'string' ? body.fileKey.trim() : '';
  const fileType = typeof body.fileType === 'string' ? body.fileType.trim() : '';

  if (!name) throw new AppError(400, 'Product name is required');
  if (!shortDescription) throw new AppError(400, 'shortDescription is required');
  if (!fullDescription) throw new AppError(400, 'fullDescription is required');
  if (!thumbnail) throw new AppError(400, 'thumbnail is required');
  if (!fileKey) throw new AppError(400, 'fileKey is required');
  if (!fileType) throw new AppError(400, 'fileType is required');

  const category = typeof body.category === 'string' ? body.category : '';
  const regularPrice = parseNumber(body.regularPrice, 'regularPrice');
  const fileSize = parseNumber(body.fileSize, 'fileSize');
  if (regularPrice < 0) throw new AppError(400, 'regularPrice must be >= 0');
  if (fileSize < 0) throw new AppError(400, 'fileSize must be >= 0');

  let discountPrice: number | undefined;
  if (body.discountPrice !== undefined && body.discountPrice !== null && body.discountPrice !== '') {
    discountPrice = parseNumber(body.discountPrice, 'discountPrice');
    if (discountPrice < 0) throw new AppError(400, 'discountPrice must be >= 0');
  }

  const previewImages = Array.isArray(body.previewImages)
    ? body.previewImages.filter((v): v is string => typeof v === 'string')
    : [];
  const tags = Array.isArray(body.tags)
    ? body.tags.filter((v): v is string => typeof v === 'string').map((t) => t.trim()).filter(Boolean)
    : [];

  return {
    sellerId,
    name,
    slug: slugify(typeof body.slug === 'string' && body.slug ? body.slug : name),
    category,
    shortDescription,
    fullDescription,
    thumbnail,
    previewImages,
    fileKey,
    fileType,
    fileSize,
    regularPrice,
    discountPrice,
    tags,
    status: 'pending' as const,
  };
}

export async function listPublicProducts(query: ProductListQuery) {
  const page = parsePositiveInt(query.page, 1);
  const limit = parsePositiveInt(query.limit, 12, 50);
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = { status: 'approved' };

  if (query.search && query.search.trim()) {
    filter.$text = { $search: query.search.trim() };
  }

  if (query.category) {
    filter.category = toObjectId(query.category, 'category');
  }

  const minPrice = query.minPrice !== undefined ? parseNumber(query.minPrice, 'minPrice') : undefined;
  const maxPrice = query.maxPrice !== undefined ? parseNumber(query.maxPrice, 'maxPrice') : undefined;
  if (minPrice !== undefined || maxPrice !== undefined) {
    const priceFilter: Record<string, number> = {};
    if (minPrice !== undefined) priceFilter.$gte = minPrice;
    if (maxPrice !== undefined) priceFilter.$lte = maxPrice;
    filter.regularPrice = priceFilter;
  }

  if (query.rating !== undefined) {
    const rating = parseNumber(query.rating, 'rating');
    filter.averageRating = { $gte: rating };
  }

  if (query.fileType && query.fileType.trim()) {
    filter.fileType = query.fileType.trim();
  }

  const sort = getSort(query.sort);

  const [data, total] = await Promise.all([
    Product.find(filter).sort(sort).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);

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

export async function listFeaturedProducts() {
  return Product.find({ status: 'approved' }).sort({ createdAt: -1 }).limit(6);
}

export async function listTrendingProducts() {
  return Product.find({ status: 'approved' }).sort({ totalSales: -1, createdAt: -1 }).limit(8);
}

export async function getPublicProductById(id: string) {
  const product = await Product.findOne({ _id: toObjectId(id, 'product id'), status: 'approved' }).populate(
    'category',
    'name slug',
  );
  if (!product) {
    throw new AppError(404, 'Product not found');
  }

  const sellerName = await getSellerName(product.sellerId);
  const obj = product.toObject();
  return {
    ...obj,
    seller: { id: product.sellerId, name: sellerName },
  };
}

export async function createProduct(body: Record<string, unknown>, sellerId: string) {
  const payload = pickProductCreatePayload(body, sellerId);
  if (!payload.slug) {
    throw new AppError(400, 'Product slug is required');
  }

  const category = await ensureCategoryExists(payload.category);

  const product = await Product.create({
    ...payload,
    category,
  });

  return product;
}

export async function listMyProducts(sellerId: string) {
  return Product.find({ sellerId }).sort({ createdAt: -1 });
}

export async function updateOwnProduct(id: string, sellerId: string, body: Record<string, unknown>) {
  const product = await Product.findById(toObjectId(id, 'product id')).select('+fileKey');
  if (!product) {
    throw new AppError(404, 'Product not found');
  }
  if (product.sellerId !== sellerId) {
    throw new AppError(403, 'You can only update your own products');
  }

  let needsReview = false;

  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name) throw new AppError(400, 'Product name cannot be empty');
    if (name !== product.name) needsReview = true;
    product.name = name;
    if (body.slug === undefined) {
      product.slug = slugify(name);
    }
  }

  if (body.slug !== undefined) {
    const slug = slugify(String(body.slug));
    if (!slug) throw new AppError(400, 'Product slug cannot be empty');
    product.slug = slug;
  }

  if (body.category !== undefined) {
    product.category = await ensureCategoryExists(String(body.category));
  }

  if (body.shortDescription !== undefined) product.shortDescription = String(body.shortDescription).trim();
  if (body.fullDescription !== undefined) product.fullDescription = String(body.fullDescription).trim();
  if (body.thumbnail !== undefined) product.thumbnail = String(body.thumbnail).trim();

  if (body.previewImages !== undefined) {
    product.previewImages = Array.isArray(body.previewImages)
      ? body.previewImages.filter((v): v is string => typeof v === 'string')
      : [];
  }

  if (body.tags !== undefined) {
    product.tags = Array.isArray(body.tags)
      ? body.tags.filter((v): v is string => typeof v === 'string').map((t) => t.trim()).filter(Boolean)
      : [];
  }

  if (body.regularPrice !== undefined) {
    const regularPrice = parseNumber(body.regularPrice, 'regularPrice');
    if (regularPrice < 0) throw new AppError(400, 'regularPrice must be >= 0');
    if (regularPrice !== product.regularPrice) needsReview = true;
    product.regularPrice = regularPrice;
  }

  if (body.discountPrice !== undefined) {
    if (body.discountPrice === null || body.discountPrice === '') {
      if (product.discountPrice !== undefined) needsReview = true;
      product.discountPrice = undefined;
    } else {
      const discountPrice = parseNumber(body.discountPrice, 'discountPrice');
      if (discountPrice < 0) throw new AppError(400, 'discountPrice must be >= 0');
      if (discountPrice !== product.discountPrice) needsReview = true;
      product.discountPrice = discountPrice;
    }
  }

  if (body.fileKey !== undefined) {
    const fileKey = String(body.fileKey).trim();
    if (!fileKey) throw new AppError(400, 'fileKey cannot be empty');
    if (fileKey !== product.fileKey) needsReview = true;
    product.fileKey = fileKey;
  }

  if (body.fileType !== undefined) {
    const fileType = String(body.fileType).trim();
    if (!fileType) throw new AppError(400, 'fileType cannot be empty');
    if (fileType !== product.fileType) needsReview = true;
    product.fileType = fileType;
  }

  if (body.fileSize !== undefined) {
    const fileSize = parseNumber(body.fileSize, 'fileSize');
    if (fileSize < 0) throw new AppError(400, 'fileSize must be >= 0');
    if (fileSize !== product.fileSize) needsReview = true;
    product.fileSize = fileSize;
  }

  // Never allow client-controlled moderation/ownership fields.
  if (needsReview) {
    product.status = 'pending';
    product.rejectionReason = undefined;
  }

  await product.save();
  return product;
}

export async function deleteProduct(id: string, user: { id: string; role: string }) {
  const product = await Product.findById(toObjectId(id, 'product id'));
  if (!product) {
    throw new AppError(404, 'Product not found');
  }

  const isOwner = product.sellerId === user.id;
  const isAdmin = user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError(403, 'You can only delete your own products');
  }

  await product.deleteOne();
  return product;
}

export async function approveProduct(id: string) {
  const product = await Product.findById(toObjectId(id, 'product id'));
  if (!product) throw new AppError(404, 'Product not found');
  product.status = 'approved';
  product.rejectionReason = undefined;
  await product.save();
  return product;
}

export async function rejectProduct(id: string, rejectionReason: unknown) {
  const reason = typeof rejectionReason === 'string' ? rejectionReason.trim() : '';
  if (!reason) {
    throw new AppError(400, 'rejectionReason is required');
  }

  const product = await Product.findById(toObjectId(id, 'product id'));
  if (!product) throw new AppError(404, 'Product not found');
  product.status = 'rejected';
  product.rejectionReason = reason;
  await product.save();
  return product;
}

export async function archiveProduct(id: string) {
  const product = await Product.findById(toObjectId(id, 'product id'));
  if (!product) throw new AppError(404, 'Product not found');
  product.status = 'archived';
  await product.save();
  return product;
}

export async function listAdminProducts(query: AdminProductListQuery) {
  const page = parsePositiveInt(query.page, 1);
  const limit = parsePositiveInt(query.limit, 20, 100);
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (query.status !== undefined) {
    const allowed: ProductStatus[] = ['pending', 'approved', 'rejected', 'archived'];
    if (!allowed.includes(query.status as ProductStatus)) {
      throw new AppError(400, 'Invalid status filter');
    }
    filter.status = query.status;
  }

  const [data, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);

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
