import { rateLimit } from 'express-rate-limit';

// Public endpoint, so keep it generous but bounded per client IP.
export const aiRecommendLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many recommendation requests. Please try again in a minute.',
  },
});
