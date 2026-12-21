import { catchAsync, sendResponse } from '../../utils';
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
