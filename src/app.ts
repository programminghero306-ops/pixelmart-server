import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { env } from './config/env';
import { AppError } from './utils';
import authRoutes from './modules/auth/auth.routes';
import categoryRoutes from './modules/category/category.routes';
import productRoutes from './modules/product/product.routes';
import adminProductRoutes from './modules/product/product.admin.routes';
import reviewRoutes from './modules/review/review.routes';
import adminReviewRoutes from './modules/review/review.admin.routes';
import sellerRoutes from './modules/seller/seller.routes';
import adminSellerRoutes from './modules/seller/seller.admin.routes';
import orderRoutes from './modules/order/order.routes';
import adminOrderRoutes from './modules/order/order.admin.routes';
import downloadRoutes from './modules/order/download.routes';
import adminPaymentRoutes from './modules/payment/payment.admin.routes';
import adminUserRoutes from './modules/user/user.admin.routes';
import userRoutes from './modules/user/user.routes';
import adminStatsRoutes from './modules/stats/stats.admin.routes';
import sellerStatsRoutes from './modules/stats/stats.seller.routes';
import buyerStatsRoutes from './modules/stats/stats.buyer.routes';
import creatorRoutes from './modules/creator/creator.routes';
import aiRoutes from './modules/ai/ai.routes';

const app = express();

app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  }),
);

app.use(express.json());

app.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'PixelMart server is running',
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/admin/products', adminProductRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use('/api/v1/admin/reviews', adminReviewRoutes);
app.use('/api/v1/seller', sellerRoutes);
app.use('/api/v1/admin/seller-applications', adminSellerRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/admin/orders', adminOrderRoutes);
app.use('/api/v1/downloads', downloadRoutes);
app.use('/api/v1/admin/payments', adminPaymentRoutes);
app.use('/api/v1/admin/users', adminUserRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/admin/stats', adminStatsRoutes);
app.use('/api/v1/seller/stats', sellerStatsRoutes);
app.use('/api/v1/buyer/stats', buyerStatsRoutes);
app.use('/api/v1/creators', creatorRoutes);
app.use('/api/v1/ai', aiRoutes);

app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const message = err instanceof AppError ? err.message : 'Internal server error';

  if (statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(env.nodeEnv === 'development' && !(err instanceof AppError) ? { error: err.message } : {}),
  });
});

export default app;
