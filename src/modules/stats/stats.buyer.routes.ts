import { Router } from 'express';
import { verifyBuyer, verifyToken } from '../../middlewares';
import * as statsController from './stats.controller';

const router = Router();

router.get('/', verifyToken, verifyBuyer, statsController.getBuyerStats);

export default router;
