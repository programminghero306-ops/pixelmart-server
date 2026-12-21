import { AppError, catchAsync, sendResponse } from '../../utils';
import * as aiService from './ai.service';

export const recommend = catchAsync(async (req, res) => {
  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';

  if (!query) {
    throw new AppError(400, 'query is required and must be a non-empty string');
  }
  if (query.length > 1000) {
    throw new AppError(400, 'query must be 1000 characters or fewer');
  }

  const data = await aiService.getRecommendations(query);
  sendResponse(res, { data });
});
