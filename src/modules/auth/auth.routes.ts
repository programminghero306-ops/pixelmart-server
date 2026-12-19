import { Router } from 'express';
import { verifyToken } from '../../middlewares';

const router = Router();

router.get('/me', verifyToken, (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user,
  });
});

export default router;
