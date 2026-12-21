import { Router } from 'express';
import { aiRecommendLimiter } from '../../middlewares';
import * as aiController from './ai.controller';

const router = Router();

router.post('/recommend', aiRecommendLimiter, aiController.recommend);

export default router;
