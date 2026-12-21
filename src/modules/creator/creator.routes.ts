import { Router } from 'express';
import * as creatorController from './creator.controller';

const router = Router();

router.get('/featured', creatorController.getFeaturedCreators);

export default router;
