import { Router } from 'express';
import { verifyAdmin, verifyToken } from '../../middlewares';
import * as reviewController from './review.controller';

const router = Router();

router.get('/', verifyToken, verifyAdmin, reviewController.getAdminReviews);
router.delete('/:id', verifyToken, verifyAdmin, reviewController.adminDeleteReview);

export default router;
