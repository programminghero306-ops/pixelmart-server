import { Router } from 'express';
import { verifyAdmin, verifyToken } from '../../middlewares';
import * as statsController from './stats.controller';

const router = Router();

router.get('/', verifyToken, verifyAdmin, statsController.getAdminStats);

export default router;
