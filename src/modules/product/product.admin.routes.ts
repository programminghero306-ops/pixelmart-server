import { Router } from 'express';
import { verifyAdmin, verifyToken } from '../../middlewares';
import * as productController from './product.controller';

const router = Router();

router.get('/', verifyToken, verifyAdmin, productController.getAdminProducts);

export default router;
