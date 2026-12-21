import { Router } from 'express';
import { verifyAdmin, verifyToken } from '../../middlewares';
import * as categoryController from './category.controller';

const router = Router();

router.get('/', categoryController.getCategories);
router.post('/', verifyToken, verifyAdmin, categoryController.createCategory);
router.patch('/:id', verifyToken, verifyAdmin, categoryController.updateCategory);

export default router;
