import { User } from '../user/user.model';

export async function getFeaturedCreators() {
  return User.aggregate([
    { $match: { role: 'seller', status: { $ne: 'blocked' } } },
    { $addFields: { sellerKey: { $ifNull: ['$id', { $toString: '$_id' }] } } },
    {
      $lookup: {
        from: 'products',
        let: { sellerKey: '$sellerKey' },
        pipeline: [
          {
            $match: {
              status: 'approved',
              $expr: { $eq: ['$sellerId', '$$sellerKey'] },
            },
          },
          { $count: 'value' },
        ],
        as: 'published',
      },
    },
    {
      $addFields: {
        publishedProductCount: { $ifNull: [{ $arrayElemAt: ['$published.value', 0] }, 0] },
      },
    },
    { $match: { publishedProductCount: { $gt: 0 } } },
    { $sort: { publishedProductCount: -1, name: 1 } },
    { $limit: 6 },
    {
      $project: {
        _id: 0,
        userId: '$sellerKey',
        name: 1,
        image: 1,
        publishedProductCount: 1,
      },
    },
  ]);
}
