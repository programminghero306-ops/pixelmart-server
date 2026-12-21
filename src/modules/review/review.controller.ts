import { AppError, catchAsync, sendResponse } from '../../utils';
import * as reviewService from './review.service';

function getAuthUser(req: { user?: { id: string; role: string } }) {
  if (!req.user) throw new AppError(401, 'Authentication required');
  return req.user;
}

export const getProductReviews = catchAsync(async (req, res) => {
  const result = await reviewService.listProductReviews(
    req.params.productId,
    req.query as Record<string, string>,
  );
  sendResponse(res, result);
});

export const getFeaturedReviews = catchAsync(async (_req, res) => {
  const data = await reviewService.listFeaturedReviews();
  sendResponse(res, { data });
});

export const createReview = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await reviewService.createReview(user.id, req.body);
  sendResponse(res, { statusCode: 201, message: 'Review created', data });
});

export const updateReview = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await reviewService.updateReview(req.params.id, user.id, req.body);
  sendResponse(res, { message: 'Review updated', data });
});

export const deleteReview = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  await reviewService.deleteOwnReview(req.params.id, user.id);
  sendResponse(res, { message: 'Review deleted' });
});

export const getMyReviews = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await reviewService.listMyReviews(user.id);
  sendResponse(res, { data });
});

export const getSellerReviews = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const result = await reviewService.listSellerProductReviews(
    user.id,
    req.query as Record<string, string>,
  );
  sendResponse(res, result);
});

export const getAdminReviews = catchAsync(async (req, res) => {
  const result = await reviewService.listAdminReviews(req.query as Record<string, string>);
  sendResponse(res, result);
});

export const adminDeleteReview = catchAsync(async (req, res) => {
  const data = await reviewService.adminDeleteReview(req.params.id, req.body?.moderationReason);
  sendResponse(res, { message: 'Review removed by admin', data });
});
