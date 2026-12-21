import { AppError, catchAsync, sendResponse } from '../../utils';
import * as orderService from './order.service';

function getAuthUser(req: { user?: { id: string; role: string } }) {
  if (!req.user) throw new AppError(401, 'Authentication required');
  return req.user;
}

export const checkout = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await orderService.createCheckoutSession(user.id, req.body);
  sendResponse(res, { statusCode: 201, message: 'Checkout session created', data });
});

export const verifyPayment = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await orderService.verifyCheckoutSession(req.params.transactionId, user.id);
  sendResponse(res, { message: 'Payment verification processed', data });
});

export const getMyOrders = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const result = await orderService.listMyOrders(user.id, req.query as Record<string, string>);
  sendResponse(res, result);
});

export const getOrderById = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await orderService.getOrderById(req.params.id, { id: user.id, role: user.role });
  sendResponse(res, { data });
});

export const downloadProduct = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await orderService.getDownloadForProduct(req.params.productId, user.id);
  sendResponse(res, { data });
});

export const getAdminOrders = catchAsync(async (req, res) => {
  const result = await orderService.listAdminOrders(req.query as Record<string, string>);
  sendResponse(res, result);
});

export const getAdminPayments = catchAsync(async (req, res) => {
  const result = await orderService.listAdminPayments(req.query as Record<string, string>);
  sendResponse(res, result);
});

export const getSellerSales = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const result = await orderService.listSellerSales(user.id, req.query as Record<string, string>);
  sendResponse(res, result);
});
