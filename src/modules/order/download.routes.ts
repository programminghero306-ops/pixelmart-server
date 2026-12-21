import { Router } from 'express';
import { verifyBuyer, verifyToken } from '../../middlewares';
import * as orderController from './order.controller';

const router = Router();

router.get('/:productId', verifyToken, verifyBuyer, orderController.downloadProduct);

export default router;
