import { Router } from 'express';
import { verifyBuyer, verifyToken } from '../../middlewares';
import * as sellerController from './seller.controller';

const router = Router();

router.post('/apply', verifyToken, verifyBuyer, sellerController.applyForSeller);
router.get('/application-status', verifyToken, sellerController.getMyApplicationStatus);

export default router;
