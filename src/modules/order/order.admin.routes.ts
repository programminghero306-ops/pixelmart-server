import { Router } from 'express';
import { verifyAdmin, verifyToken } from '../../middlewares';
import * as orderController from './order.controller';

const router = Router();

router.get('/', verifyToken, verifyAdmin, orderController.getAdminOrders);

export default router;
