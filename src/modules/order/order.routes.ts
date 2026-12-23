import { Router } from 'express';
import { verifyAdmin, verifyBuyer, verifyToken } from '../../middlewares';
import * as orderController from './order.controller';

const router = Router();

router.post('/validate-coupon', verifyToken, orderController.validateCoupon);
router.post('/checkout', verifyToken, verifyBuyer, orderController.checkout);
router.get('/verify/:transactionId', verifyToken, verifyBuyer, orderController.verifyPayment);
router.get('/my', verifyToken, verifyBuyer, orderController.getMyOrders);
router.get('/:id', verifyToken, orderController.getOrderById);

export default router;
