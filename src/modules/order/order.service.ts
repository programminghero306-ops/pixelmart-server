import crypto from 'crypto';
import { Types } from 'mongoose';
import { getStripe } from '../../config/stripe';
import { env } from '../../config/env';
import { AppError } from '../../utils';
import { Product } from '../product/product.model';
import { Payment } from '../payment/payment.model';
import { User } from '../user/user.model';
import { getUserUsedCoupons, markCouponUsedForUser } from '../user/user.service';
import { HIDDEN_COUPON_CODE, HIDDEN_COUPON_DISCOUNT_PERCENT, normalizeCouponCode } from './coupon';
import { Order, type IOrderItem } from './order.model';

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

function normalizeIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter((v): v is string => typeof v === 'string' && v.trim().length > 0))];
}

export async function validateCoupon(buyerId: string, rawCode: unknown) {
  const code = normalizeCouponCode(rawCode);
  if (!code || code !== HIDDEN_COUPON_CODE) {
    throw new AppError(400, 'Invalid coupon code');
  }

  const usedCodes = await getUserUsedCoupons(buyerId);
  if (usedCodes.includes(code)) {
    throw new AppError(400, 'Coupon already used');
  }

  return { valid: true, discountPercent: HIDDEN_COUPON_DISCOUNT_PERCENT };
}

export async function createCheckoutSession(
  buyerId: string,
  body: { productIds?: unknown; couponCode?: unknown },
) {
  const productIds = normalizeIds(body.productIds);
  if (productIds.length === 0) {
    throw new AppError(400, 'productIds must be a non-empty array');
  }

  const objectIds = productIds.map((id) => toObjectId(id, 'product id'));
  const products = await Product.find({
    _id: { $in: objectIds },
    status: 'approved',
  });

  if (products.length !== objectIds.length) {
    throw new AppError(400, 'One or more products are unavailable for purchase');
  }

  // Preserve client-requested uniqueness but do not trust client prices.
  const productMap = new Map(products.map((p) => [String(p._id), p]));
  const items: IOrderItem[] = objectIds.map((id) => {
    const product = productMap.get(String(id));
    if (!product) {
      throw new AppError(400, 'One or more products are unavailable for purchase');
    }
    const effectivePrice =
      typeof product.discountPrice === 'number' ? product.discountPrice : product.regularPrice;
    return {
      productId: product._id,
      sellerId: product.sellerId,
      name: product.name,
      price: effectivePrice,
      quantity: 1,
    };
  });

  const subtotal = items.reduce((sum, item) => {
    const product = productMap.get(String(item.productId));
    return sum + (product?.regularPrice ?? item.price) * item.quantity;
  }, 0);
  const productTotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  // Re-validate server-side; a coupon can only be applied once per user.
  const rawCoupon = normalizeCouponCode(body.couponCode);
  let couponCode: string | undefined;
  let discountPercent = 0;
  if (rawCoupon) {
    const validated = await validateCoupon(buyerId, rawCoupon);
    couponCode = HIDDEN_COUPON_CODE;
    discountPercent = validated.discountPercent;
  }

  const discountedItems = items.map((item) => ({
    ...item,
    price: couponCode
      ? Number((item.price * (1 - discountPercent / 100)).toFixed(2))
      : item.price,
  }));
  const totalAmount = Number(
    discountedItems.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2),
  );
  const discountAmount = couponCode
    ? Number((productTotal - totalAmount).toFixed(2))
    : 0;
  const discount = Number((subtotal - productTotal + discountAmount).toFixed(2));

  if (totalAmount <= 0) {
    throw new AppError(400, 'Order total must be greater than zero');
  }

  const tempTransactionId = `pending_${crypto.randomUUID()}`;

  const order = await Order.create({
    buyerId,
    items,
    subtotal,
    discount,
    discountAmount,
    couponCode,
    totalAmount,
    paymentStatus: 'pending',
    orderStatus: 'pending',
    transactionId: tempTransactionId,
  });

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      client_reference_id: String(order._id),
      line_items: discountedItems.map((item) => ({
        quantity: item.quantity,
        price_data: {
          currency: 'usd',
          unit_amount: Math.round(item.price * 100),
          product_data: {
            name: item.name,
          },
        },
      })),
      metadata: {
        orderId: String(order._id),
        buyerId,
        transactionRef: tempTransactionId,
      },
      success_url: `${env.clientUrl}/payment-success?transactionId={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.clientUrl}/payment-cancelled?transactionId={CHECKOUT_SESSION_ID}`,
    });

    if (!session.url) {
      throw new AppError(502, 'Stripe did not return a checkout URL');
    }

    order.transactionId = session.id;
    await order.save();

    return {
      url: session.url,
      transactionId: session.id,
      orderId: order._id,
      order,
      subtotal,
      discount,
      discountAmount,
      totalAmount,
    };
  } catch (error) {
    // Keep order as pending for traceability; mark payment failed only if Stripe setup failed.
    order.paymentStatus = 'failed';
    order.orderStatus = 'cancelled';
    await order.save();
    throw error;
  }
}

export async function verifyCheckoutSession(transactionId: string, buyerId: string) {
  const order = await Order.findOne({ transactionId, buyerId });
  if (!order) {
    throw new AppError(404, 'Order not found for this transaction');
  }

  if (order.paymentStatus === 'paid') {
    const payment = await Payment.findOne({ transactionId }).lean();
    return {
      order,
      payment,
      alreadyVerified: true,
    };
  }

  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(transactionId);

  if (session.payment_status !== 'paid') {
    if (session.payment_status === 'unpaid') {
      return {
        order,
        payment: null,
        alreadyVerified: false,
        paid: false,
      };
    }
    throw new AppError(400, `Payment is not completed (status: ${session.payment_status})`);
  }

  // Atomic/idempotent guard: only the first verifier transitions pending -> paid.
  const claimedOrder = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: 'pending' },
    {
      $set: {
        paymentStatus: 'paid',
        orderStatus: 'completed',
      },
    },
    { returnDocument: 'after' },
  );

  if (!claimedOrder) {
    const freshOrder = await Order.findById(order._id);
    const payment = await Payment.findOne({ transactionId }).lean();
    return { order: freshOrder, payment, alreadyVerified: true };
  }

  const amount = typeof session.amount_total === 'number' ? session.amount_total / 100 : claimedOrder.totalAmount;

  const payment = await Payment.findOneAndUpdate(
    { transactionId },
    {
      $set: {
        orderId: claimedOrder._id,
        buyerId: claimedOrder.buyerId,
        transactionId,
        gateway: 'stripe',
        amount,
        status: 'success',
        validatedAt: new Date(),
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );

  for (const item of claimedOrder.items) {
    await Product.findByIdAndUpdate(item.productId, {
      $inc: { totalSales: item.quantity },
    });
  }

  // Redeem the hidden coupon only after payment is successfully verified.
  if (claimedOrder.couponCode) {
    await markCouponUsedForUser(claimedOrder.buyerId, claimedOrder.couponCode);
  }

  return {
    order: claimedOrder,
    payment,
    alreadyVerified: false,
    paid: true,
  };
}

export async function listMyOrders(buyerId: string, query: { page?: string; limit?: string }) {
  const page = parsePositiveInt(query.page, 1);
  const limit = parsePositiveInt(query.limit, 10, 50);
  const skip = (page - 1) * limit;

  const filter = { buyerId };
  const [data, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);

  return {
    data,
    meta: { total, page, totalPages: Math.max(1, Math.ceil(total / limit)), limit },
  };
}

export async function getOrderById(
  orderId: string,
  user: { id: string; role: string },
) {
  const order = await Order.findById(toObjectId(orderId, 'order id'));
  if (!order) {
    throw new AppError(404, 'Order not found');
  }

  const isOwner = order.buyerId === user.id;
  const isAdmin = user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError(403, 'You do not have access to this order');
  }

  return order;
}

export async function getDownloadForProduct(productId: string, buyer: { id: string; email: string }) {
  const productObjectId = toObjectId(productId, 'product id');

  const paidOrder = await Order.findOne({
    buyerId: buyer.id,
    paymentStatus: 'paid',
    'items.productId': productObjectId,
  })
    .sort({ updatedAt: 1 })
    .select('updatedAt createdAt');

  if (!paidOrder) {
    throw new AppError(403, 'You can only download products you have purchased');
  }

  const product = await Product.findById(productObjectId).select('+fileKey name slug fileType');
  if (!product) {
    throw new AppError(404, 'Product not found');
  }

  const fileKey = (product as unknown as { fileKey?: string }).fileKey;
  if (!fileKey) {
    throw new AppError(404, 'Download file is not available');
  }

  return {
    productId: String(product._id),
    name: product.name,
    slug: (product as unknown as { slug?: string }).slug || '',
    fileType: product.fileType || 'txt',
    fileKey,
    buyerEmail: buyer.email,
    purchasedAt: paidOrder.updatedAt || paidOrder.createdAt,
  };
}

export async function listAdminOrders(query: {
  search?: string;
  status?: string;
  page?: string;
  limit?: string;
}) {
  const page = parsePositiveInt(query.page, 1);
  const limit = parsePositiveInt(query.limit, 20, 100);
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};

  if (query.status) {
    const allowed = ['pending', 'completed', 'cancelled'];
    if (!allowed.includes(query.status)) {
      throw new AppError(400, 'Invalid order status filter');
    }
    filter.orderStatus = query.status;
  }

  if (query.search?.trim()) {
    const search = query.search.trim();
    const or: Record<string, unknown>[] = [];

    if (Types.ObjectId.isValid(search)) {
      or.push({ _id: new Types.ObjectId(search) });
    }
    or.push({ transactionId: { $regex: search, $options: 'i' } });

    const users = await User.find({ email: { $regex: search, $options: 'i' } })
      .select({ id: 1, _id: 1 })
      .lean();
    const buyerIds = users.flatMap((u) => {
      const record = u as { id?: string; _id?: unknown };
      return [record.id, record._id ? String(record._id) : undefined].filter(
        (v): v is string => typeof v === 'string' && v.length > 0,
      );
    });
    if (buyerIds.length > 0) {
      or.push({ buyerId: { $in: [...new Set(buyerIds)] } });
    }

    filter.$or = or;
  }

  const [data, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);

  return {
    data,
    meta: { total, page, totalPages: Math.max(1, Math.ceil(total / limit)), limit },
  };
}

export async function listAdminPayments(query: {
  search?: string;
  status?: string;
  page?: string;
  limit?: string;
}) {
  const page = parsePositiveInt(query.page, 1);
  const limit = parsePositiveInt(query.limit, 20, 100);
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (query.status) {
    const allowed = ['pending', 'success', 'failed', 'cancelled'];
    if (!allowed.includes(query.status)) {
      throw new AppError(400, 'Invalid payment status filter');
    }
    filter.status = query.status;
  }

  if (query.search?.trim()) {
    filter.transactionId = { $regex: query.search.trim(), $options: 'i' };
  }

  const [data, total] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Payment.countDocuments(filter),
  ]);

  return {
    data,
    meta: { total, page, totalPages: Math.max(1, Math.ceil(total / limit)), limit },
  };
}

export async function listSellerSales(sellerId: string, query: { page?: string; limit?: string }) {
  const page = parsePositiveInt(query.page, 1);
  const limit = parsePositiveInt(query.limit, 20, 100);
  const skip = (page - 1) * limit;

  const match = {
    paymentStatus: 'paid' as const,
    'items.sellerId': sellerId,
  };

  const [orders, totalOrders] = await Promise.all([
    Order.find(match).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments(match),
  ]);

  const items = orders.flatMap((order) =>
    order.items
      .filter((item) => item.sellerId === sellerId)
      .map((item) => {
        const gross = Number((item.price * item.quantity).toFixed(2));
        const commission = Number((gross * 0.1).toFixed(2));
        const net = Number((gross - commission).toFixed(2));
        return {
          orderId: order._id,
          transactionId: order.transactionId,
          productId: item.productId,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          gross,
          commission,
          net,
          soldAt: order.createdAt,
        };
      }),
  );

  const allPaidOrders = await Order.find(match).select({ items: 1 }).lean();
  let grossTotal = 0;
  for (const order of allPaidOrders) {
    for (const item of order.items) {
      if (item.sellerId === sellerId) {
        grossTotal += item.price * item.quantity;
      }
    }
  }
  grossTotal = Number(grossTotal.toFixed(2));
  const commissionTotal = Number((grossTotal * 0.1).toFixed(2));
  const netTotal = Number((grossTotal - commissionTotal).toFixed(2));

  return {
    data: items,
    summary: {
      gross: grossTotal,
      commissionRate: 0.1,
      commission: commissionTotal,
      net: netTotal,
    },
    meta: {
      total: totalOrders,
      page,
      totalPages: Math.max(1, Math.ceil(totalOrders / limit)),
      limit,
    },
  };
}
