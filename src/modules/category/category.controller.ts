import { catchAsync, sendResponse } from '../../utils';
import * as categoryService from './category.service';

export const getCategories = catchAsync(async (_req, res) => {
  const categories = await categoryService.listActiveCategories();
  sendResponse(res, { data: categories });
});

export const createCategory = catchAsync(async (req, res) => {
  const category = await categoryService.createCategory(req.body);
  sendResponse(res, { statusCode: 201, message: 'Category created', data: category });
});

export const updateCategory = catchAsync(async (req, res) => {
  const category = await categoryService.updateCategory(req.params.id, req.body);
  sendResponse(res, { message: 'Category updated', data: category });
});
