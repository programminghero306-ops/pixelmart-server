import { Router } from 'express';
import { verifyAdmin, verifyToken } from '../../middlewares';
import * as orderController from '../order/order.controller';

const router = Router();

router.get('/', verifyToken, verifyAdmin, orderController.getAdminPayments);

export default router;
