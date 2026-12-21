import { Router } from 'express';
import { verifySeller, verifyToken } from '../../middlewares';
import * as statsController from './stats.controller';

const router = Router();

router.get('/', verifyToken, verifySeller, statsController.getSellerStats);

export default router;
