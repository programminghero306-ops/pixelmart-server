import { Router } from 'express';
import { verifyBuyer, verifySeller, verifyToken } from '../../middlewares';
import * as sellerController from './seller.controller';
import * as orderController from '../order/order.controller';

const router = Router();

router.post('/apply', verifyToken, verifyBuyer, sellerController.applyForSeller);
router.get('/application-status', verifyToken, sellerController.getMyApplicationStatus);
router.get('/sales', verifyToken, verifySeller, orderController.getSellerSales);

export default router;
