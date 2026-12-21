import { AppError, catchAsync, sendResponse } from '../../utils';
import * as sellerService from './seller.service';

function getAuthUser(req: { user?: { id: string; role: string } }) {
  if (!req.user) throw new AppError(401, 'Authentication required');
  return req.user;
}

export const applyForSeller = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await sellerService.applyForSeller(user.id, req.body);
  sendResponse(res, { statusCode: 201, message: 'Seller application submitted', data });
});

export const getMyApplicationStatus = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await sellerService.getMyApplicationStatus(user.id);
  sendResponse(res, { data });
});

export const getSellerApplications = catchAsync(async (_req, res) => {
  const data = await sellerService.listSellerApplications();
  sendResponse(res, { data });
});

export const reviewSellerApplication = catchAsync(async (req, res) => {
  const data = await sellerService.reviewSellerApplication(req.params.userId, req.body);
  sendResponse(res, { message: 'Seller application updated', data });
});
