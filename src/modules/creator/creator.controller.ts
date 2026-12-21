import { catchAsync, sendResponse } from '../../utils';
import * as creatorService from './creator.service';

export const getFeaturedCreators = catchAsync(async (_req, res) => {
  const data = await creatorService.getFeaturedCreators();
  sendResponse(res, { data });
});
