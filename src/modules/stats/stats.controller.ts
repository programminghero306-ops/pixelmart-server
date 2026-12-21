import { catchAsync, sendResponse } from '../../utils';
import * as statsService from './stats.service';

export const getAdminStats = catchAsync(async (_req, res) => {
  const data = await statsService.getAdminStats();
  sendResponse(res, { data });
});

export const getSellerStats = catchAsync(async (req, res) => {
  if (!req.user) {
    sendResponse(res, { statusCode: 401, success: false, message: 'Authentication required' });
    return;
  }
  const data = await statsService.getSellerStats(req.user.id);
  sendResponse(res, { data });
});

export const getBuyerStats = catchAsync(async (req, res) => {
  if (!req.user) {
    sendResponse(res, { statusCode: 401, success: false, message: 'Authentication required' });
    return;
  }
  const data = await statsService.getBuyerStats(req.user.id);
  sendResponse(res, { data });
});
