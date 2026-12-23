import { Router } from 'express';
import { verifyToken } from '../../middlewares';
import * as userController from './user.controller';

const router = Router();

router.get('/me/wishlist', verifyToken, userController.getWishlist);
router.patch('/me/wishlist', verifyToken, userController.toggleWishlist);

export default router;
