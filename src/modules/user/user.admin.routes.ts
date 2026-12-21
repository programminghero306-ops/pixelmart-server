import { Router } from 'express';
import { verifyAdmin, verifyToken } from '../../middlewares';
import * as userController from './user.controller';

const router = Router();

router.get('/', verifyToken, verifyAdmin, userController.getUsers);
router.patch('/:id/role', verifyToken, verifyAdmin, userController.updateRole);
router.patch('/:id/block', verifyToken, verifyAdmin, userController.blockUser);
router.patch('/:id/unblock', verifyToken, verifyAdmin, userController.unblockUser);

export default router;
