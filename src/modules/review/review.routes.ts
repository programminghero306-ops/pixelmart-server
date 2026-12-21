import { Router } from 'express';
import { verifyAdmin, verifyBuyer, verifySeller, verifyToken } from '../../middlewares';
import * as reviewController from './review.controller';

const router = Router();

// Public
router.get('/product/:productId', reviewController.getProductReviews);
router.get('/featured', reviewController.getFeaturedReviews);

// Buyer
router.post('/', verifyToken, verifyBuyer, reviewController.createReview);
router.get('/my', verifyToken, verifyBuyer, reviewController.getMyReviews);
router.patch('/:id', verifyToken, verifyBuyer, reviewController.updateReview);
router.delete('/:id', verifyToken, verifyBuyer, reviewController.deleteReview);

// Seller (read-only)
router.get('/seller', verifyToken, verifySeller, reviewController.getSellerReviews);

export default router;
