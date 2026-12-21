import { AppError, catchAsync, sendResponse } from '../../utils';
import * as productService from './product.service';

function getAuthUser(req: { user?: { id: string; role: string } }) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required');
  }
  return req.user;
}

export const getProducts = catchAsync(async (req, res) => {
  const result = await productService.listPublicProducts(req.query as Record<string, string>);
  sendResponse(res, result);
});

export const getFeaturedProducts = catchAsync(async (_req, res) => {
  const data = await productService.listFeaturedProducts();
  sendResponse(res, { data });
});

export const getTrendingProducts = catchAsync(async (_req, res) => {
  const data = await productService.listTrendingProducts();
  sendResponse(res, { data });
});

export const getProductById = catchAsync(async (req, res) => {
  const data = await productService.getPublicProductById(req.params.id);
  sendResponse(res, { data });
});

export const createProduct = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await productService.createProduct(req.body as Record<string, unknown>, user.id);
  sendResponse(res, { statusCode: 201, message: 'Product created and pending approval', data });
});

export const getMyProducts = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await productService.listMyProducts(user.id);
  sendResponse(res, { data });
});

export const updateMyProduct = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await productService.updateOwnProduct(
    req.params.id,
    user.id,
    req.body as Record<string, unknown>,
  );
  sendResponse(res, { message: 'Product updated', data });
});

export const deleteProduct = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  await productService.deleteProduct(req.params.id, { id: user.id, role: user.role });
  sendResponse(res, { message: 'Product deleted' });
});

export const approveProduct = catchAsync(async (req, res) => {
  const data = await productService.approveProduct(req.params.id);
  sendResponse(res, { message: 'Product approved', data });
});

export const rejectProduct = catchAsync(async (req, res) => {
  const data = await productService.rejectProduct(req.params.id, req.body?.rejectionReason);
  sendResponse(res, { message: 'Product rejected', data });
});

export const archiveProduct = catchAsync(async (req, res) => {
  const data = await productService.archiveProduct(req.params.id);
  sendResponse(res, { message: 'Product archived', data });
});

export const getAdminProducts = catchAsync(async (req, res) => {
  const result = await productService.listAdminProducts(req.query as Record<string, string>);
  sendResponse(res, result);
});
