import { AppError, catchAsync, sendResponse } from '../../utils';
import { makeLicensePdf, makeLicenseZip } from './download-files';
import * as orderService from './order.service';

function getAuthUser(req: { user?: { id: string; role: string } }) {
  if (!req.user) throw new AppError(401, 'Authentication required');
  return req.user;
}

export const validateCoupon = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await orderService.validateCoupon(user.id, req.body?.couponCode);
  sendResponse(res, { data });
});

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

function sanitizeFilename(name: string): string {
  const cleaned = name
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return cleaned || 'download';
}

export const downloadProduct = catchAsync(async (req, res) => {
  const user = getAuthUser(req);
  const data = await orderService.getDownloadForProduct(req.params.productId, {
    id: user.id,
    email: (req.user as { email?: string } | undefined)?.email || '',
  });

  const fileKey = String(data.fileKey || '').trim();

  // If the product points to a real hosted file, redirect after purchase verification.
  if (/^https:\/\//i.test(fileKey)) {
    res.redirect(302, fileKey);
    return;
  }

  const licenseInfo = {
    productName: data.name || 'PixelMart Product',
    buyerEmail: data.buyerEmail,
    purchasedAt: data.purchasedAt,
  };
  const safeBase = sanitizeFilename(data.slug || data.name || 'product');
  const isPdf = String(data.fileType || '').trim().toLowerCase() === 'pdf';

  const buffer = isPdf ? makeLicensePdf(licenseInfo) : await makeLicenseZip(licenseInfo);
  const filename = `${safeBase}.${isPdf ? 'pdf' : 'zip'}`;

  res.setHeader('Content-Type', isPdf ? 'application/pdf' : 'application/zip');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
  );
  res.setHeader('Content-Length', String(buffer.length));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(buffer);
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
