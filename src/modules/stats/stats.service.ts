import { Order } from '../order/order.model';
import { Product } from '../product/product.model';
import { Review } from '../review/review.model';
import { User } from '../user/user.model';

const monthFormat = '%Y-%m';

function monthExpression(dateField: string) {
  return { $dateToString: { format: monthFormat, date: `$${dateField}` } };
}

export async function getAdminStats() {
  const [userResult] = await User.aggregate([
    {
      $facet: {
        total: [{ $count: 'value' }],
        sellers: [{ $match: { role: 'seller' } }, { $count: 'value' }],
        buyers: [{ $match: { role: 'buyer' } }, { $count: 'value' }],
      },
    },
    {
      $project: {
        _id: 0,
        totalUsers: { $ifNull: [{ $arrayElemAt: ['$total.value', 0] }, 0] },
        sellers: { $ifNull: [{ $arrayElemAt: ['$sellers.value', 0] }, 0] },
        buyers: { $ifNull: [{ $arrayElemAt: ['$buyers.value', 0] }, 0] },
      },
    },
  ]);

  const [productResult] = await Product.aggregate([
    {
      $facet: {
        total: [{ $count: 'value' }],
        pending: [{ $match: { status: 'pending' } }, { $count: 'value' }],
      },
    },
    {
      $project: {
        _id: 0,
        products: { $ifNull: [{ $arrayElemAt: ['$total.value', 0] }, 0] },
        pendingApprovals: { $ifNull: [{ $arrayElemAt: ['$pending.value', 0] }, 0] },
      },
    },
  ]);

  const [orderResult] = await Order.aggregate([
    {
      $facet: {
        total: [{ $count: 'value' }],
        gross: [
          { $match: { paymentStatus: 'paid' } },
          { $group: { _id: null, value: { $sum: '$totalAmount' } } },
          { $project: { _id: 0, value: { $round: ['$value', 2] } } },
        ],
      },
    },
    {
      $project: {
        _id: 0,
        totalOrders: { $ifNull: [{ $arrayElemAt: ['$total.value', 0] }, 0] },
        verifiedGrossRevenue: { $ifNull: [{ $arrayElemAt: ['$gross.value', 0] }, 0] },
      },
    },
  ]);

  const monthlySales = await Order.aggregate([
    { $match: { paymentStatus: 'paid' } },
    { $addFields: { month: monthExpression('createdAt') } },
    {
      $group: {
        _id: '$month',
        sales: { $sum: 1 },
        revenue: { $sum: '$totalAmount' },
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id: 0,
        month: '$_id',
        sales: 1,
        revenue: { $round: ['$revenue', 2] },
      },
    },
  ]);

  const registrationsByMonth = await User.aggregate([
    { $match: { createdAt: { $type: 'date' } } },
    { $addFields: { month: monthExpression('createdAt') } },
    { $group: { _id: '$month', users: { $sum: 1 } } },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, month: '$_id', users: 1 } },
  ]);

  const productsByCategory = await Product.aggregate([
    {
      $lookup: {
        from: 'categories',
        localField: 'category',
        foreignField: '_id',
        as: 'categoryInfo',
      },
    },
    { $addFields: { categoryDoc: { $arrayElemAt: ['$categoryInfo', 0] } } },
    {
      $group: {
        _id: '$category',
        category: { $first: { $ifNull: ['$categoryDoc.name', 'Uncategorized'] } },
        slug: { $first: { $ifNull: ['$categoryDoc.slug', 'uncategorized'] } },
        count: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        categoryId: { $toString: '$_id' },
        category: 1,
        slug: 1,
        count: 1,
      },
    },
    { $sort: { count: -1, category: 1 } },
  ]);

  return {
    ...userResult,
    ...productResult,
    ...orderResult,
    monthlySales,
    registrationsByMonth,
    productsByCategory,
  };
}

export async function getSellerStats(sellerId: string) {
  const [productResult] = await Product.aggregate([
    { $match: { sellerId } },
    {
      $facet: {
        total: [{ $count: 'value' }],
        approved: [{ $match: { status: 'approved' } }, { $count: 'value' }],
        pending: [{ $match: { status: 'pending' } }, { $count: 'value' }],
        rejected: [{ $match: { status: 'rejected' } }, { $count: 'value' }],
        rating: [
          { $match: { ratingCount: { $gt: 0 } } },
          { $group: { _id: null, value: { $avg: '$averageRating' } } },
          { $project: { _id: 0, value: { $round: ['$value', 2] } } },
        ],
      },
    },
    {
      $project: {
        _id: 0,
        totalProducts: { $ifNull: [{ $arrayElemAt: ['$total.value', 0] }, 0] },
        approved: { $ifNull: [{ $arrayElemAt: ['$approved.value', 0] }, 0] },
        pending: { $ifNull: [{ $arrayElemAt: ['$pending.value', 0] }, 0] },
        rejected: { $ifNull: [{ $arrayElemAt: ['$rejected.value', 0] }, 0] },
        averageRating: { $ifNull: [{ $arrayElemAt: ['$rating.value', 0] }, 0] },
      },
    },
  ]);

  const [salesResult] = await Order.aggregate([
    { $match: { paymentStatus: 'paid', 'items.sellerId': sellerId } },
    { $unwind: '$items' },
    { $match: { 'items.sellerId': sellerId } },
    {
      $group: {
        _id: null,
        totalSales: { $sum: '$items.quantity' },
        gross: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
      },
    },
    {
      $project: {
        _id: 0,
        totalSales: 1,
        gross: { $round: ['$gross', 2] },
        commission: { $round: [{ $multiply: ['$gross', 0.1] }, 2] },
        net: { $round: [{ $multiply: ['$gross', 0.9] }, 2] },
      },
    },
  ]);

  const monthlySales = await Order.aggregate([
    { $match: { paymentStatus: 'paid', 'items.sellerId': sellerId } },
    { $unwind: '$items' },
    { $match: { 'items.sellerId': sellerId } },
    { $addFields: { month: monthExpression('createdAt') } },
    {
      $group: {
        _id: '$month',
        units: { $sum: '$items.quantity' },
        revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id: 0,
        month: '$_id',
        units: 1,
        revenue: { $round: ['$revenue', 2] },
      },
    },
  ]);

  const bestSellingProducts = await Order.aggregate([
    { $match: { paymentStatus: 'paid', 'items.sellerId': sellerId } },
    { $unwind: '$items' },
    { $match: { 'items.sellerId': sellerId } },
    {
      $group: {
        _id: '$items.productId',
        name: { $first: '$items.name' },
        unitsSold: { $sum: '$items.quantity' },
        gross: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
      },
    },
    { $sort: { unitsSold: -1, gross: -1 } },
    { $limit: 10 },
    {
      $project: {
        _id: 0,
        productId: { $toString: '$_id' },
        name: 1,
        unitsSold: 1,
        gross: { $round: ['$gross', 2] },
      },
    },
  ]);

  return {
    ...productResult,
    ...salesResult,
    monthlySales,
    bestSellingProducts,
  };
}

export async function getBuyerStats(buyerId: string) {
  const [purchaseResult] = await Order.aggregate([
    { $match: { buyerId, paymentStatus: 'paid' } },
    {
      $facet: {
        totalPurchases: [{ $count: 'value' }],
        totalSpent: [
          { $group: { _id: null, value: { $sum: '$totalAmount' } } },
          { $project: { _id: 0, value: { $round: ['$value', 2] } } },
        ],
        downloadable: [
          { $unwind: '$items' },
          { $group: { _id: null, productIds: { $addToSet: '$items.productId' } } },
          { $project: { _id: 0, value: { $size: '$productIds' } } },
        ],
      },
    },
    {
      $project: {
        _id: 0,
        totalPurchases: { $ifNull: [{ $arrayElemAt: ['$totalPurchases.value', 0] }, 0] },
        totalSpent: { $ifNull: [{ $arrayElemAt: ['$totalSpent.value', 0] }, 0] },
        downloadableProductCount: { $ifNull: [{ $arrayElemAt: ['$downloadable.value', 0] }, 0] },
      },
    },
  ]);

  const [reviewResult] = await Review.aggregate([
    { $match: { buyerId } },
    { $count: 'value' },
  ]);

  const recentPurchases = await Order.aggregate([
    { $match: { buyerId, paymentStatus: 'paid' } },
    { $sort: { createdAt: -1 } },
    { $limit: 5 },
    {
      $project: {
        _id: 0,
        orderId: { $toString: '$_id' },
        transactionId: 1,
        totalAmount: 1,
        orderStatus: 1,
        itemCount: { $size: '$items' },
        createdAt: 1,
      },
    },
  ]);

  return {
    ...purchaseResult,
    totalReviews: reviewResult?.value ?? 0,
    recentPurchases,
  };
}
