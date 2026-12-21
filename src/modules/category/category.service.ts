import { AppError } from '../../utils';
import { Category, type ICategory } from './category.model';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export async function listActiveCategories() {
  return Category.find({ isActive: true }).sort({ name: 1 });
}

export async function createCategory(payload: Partial<ICategory>) {
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (!name) {
    throw new AppError(400, 'Category name is required');
  }

  const slug = slugify(typeof payload.slug === 'string' && payload.slug ? payload.slug : name);
  if (!slug) {
    throw new AppError(400, 'Category slug is required');
  }

  const existing = await Category.findOne({ slug });
  if (existing) {
    throw new AppError(409, 'Category slug already exists');
  }

  return Category.create({
    name,
    slug,
    description: typeof payload.description === 'string' ? payload.description : undefined,
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
  });
}

export async function updateCategory(id: string, payload: Partial<ICategory>) {
  const category = await Category.findById(id);
  if (!category) {
    throw new AppError(404, 'Category not found');
  }

  if (payload.name !== undefined) {
    const name = String(payload.name).trim();
    if (!name) throw new AppError(400, 'Category name cannot be empty');
    category.name = name;
    if (payload.slug === undefined) {
      category.slug = slugify(name);
    }
  }

  if (payload.slug !== undefined) {
    const slug = slugify(String(payload.slug));
    if (!slug) throw new AppError(400, 'Category slug cannot be empty');
    const existing = await Category.findOne({ slug, _id: { $ne: category._id } });
    if (existing) throw new AppError(409, 'Category slug already exists');
    category.slug = slug;
  }

  if (payload.description !== undefined) {
    category.description = String(payload.description);
  }

  if (payload.isActive !== undefined) {
    category.isActive = Boolean(payload.isActive);
  }

  await category.save();
  return category;
}
