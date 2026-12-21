import { Router } from 'express';
import { verifyAdmin, verifyToken } from '../../middlewares';
import * as sellerController from './seller.controller';

const router = Router();

router.get('/', verifyToken, verifyAdmin, sellerController.getSellerApplications);
router.patch('/:userId', verifyToken, verifyAdmin, sellerController.reviewSellerApplication);

export default router;
