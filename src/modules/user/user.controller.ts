import { AppError, catchAsync, sendResponse } from '../../utils';
import * as userService from './user.service';

export const getUsers = catchAsync(async (req, res) => {
  const result = await userService.listAdminUsers(req.query as Record<string, string>);
  sendResponse(res, result);
});

export const updateRole = catchAsync(async (req, res) => {
  const data = await userService.changeUserRole(req.params.id, req.body?.role);
  sendResponse(res, { message: 'User role updated', data });
});

export const blockUser = catchAsync(async (req, res) => {
  const data = await userService.setUserStatus(req.params.id, 'blocked');
  sendResponse(res, { message: 'User blocked', data });
});

export const unblockUser = catchAsync(async (req, res) => {
  const data = await userService.setUserStatus(req.params.id, 'active');
  sendResponse(res, { message: 'User unblocked', data });
});

export const getWishlist = catchAsync(async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new AppError(401, 'Authentication required');
  const wishlist = await userService.getUserWishlist(userId);
  sendResponse(res, { data: { wishlist } });
});

export const toggleWishlist = catchAsync(async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new AppError(401, 'Authentication required');
  const productId = typeof req.body?.productId === 'string' ? req.body.productId.trim() : '';
  if (!productId) throw new AppError(400, 'productId is required');
  const data = await userService.toggleUserWishlist(userId, productId);
  sendResponse(res, {
    message: data.wishlisted ? 'Added to wishlist' : 'Removed from wishlist',
    data,
  });
});
