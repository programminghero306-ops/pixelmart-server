import { Router } from 'express';
import { verifyAdmin, verifySeller, verifyToken } from '../../middlewares';
import * as productController from './product.controller';

const router = Router();

// Public
router.get('/', productController.getProducts);
router.get('/featured', productController.getFeaturedProducts);
router.get('/trending', productController.getTrendingProducts);

// Seller
router.get('/my', verifyToken, verifySeller, productController.getMyProducts);
router.post('/', verifyToken, verifySeller, productController.createProduct);

// Public detail (must be after /featured, /trending, /my)
router.get('/:id', productController.getProductById);

// Seller/Admin mutations
router.patch('/:id', verifyToken, verifySeller, productController.updateMyProduct);
router.delete('/:id', verifyToken, productController.deleteProduct);

// Admin moderation
router.patch('/:id/approve', verifyToken, verifyAdmin, productController.approveProduct);
router.patch('/:id/reject', verifyToken, verifyAdmin, productController.rejectProduct);
router.patch('/:id/archive', verifyToken, verifyAdmin, productController.archiveProduct);

export default router;
