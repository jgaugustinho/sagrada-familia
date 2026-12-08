// Validation constants shared by the API (Zod schemas) and the admin forms.
export const CATEGORY_NAME_MAX_LENGTH = 60;
export const CATEGORY_SLUG_MAX_LENGTH = 80;
export const CATEGORY_EYEBROW_MAX_LENGTH = 45;
export const CATEGORY_DESCRIPTION_MAX_LENGTH = 260;
export const CATEGORY_SEO_TITLE_RECOMMENDED_LENGTH = 60;
export const CATEGORY_SEO_TITLE_MAX_LENGTH = 160;
export const CATEGORY_SEO_DESCRIPTION_RECOMMENDED_LENGTH = 160;
export const CATEGORY_SEO_DESCRIPTION_MAX_LENGTH = 320;
export const CATEGORY_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Responses
export interface SubCategoryDto {
  id: number;
  categoryId: number;
  name: string;
  slug: string;
  seoTitle: string | null;
  seoDescription: string | null;
  productCount: number;
}

export interface CategoryDto {
  id: number;
  name: string;
  slug: string;
  eyebrow: string;
  description: string;
  seoTitle: string | null;
  seoDescription: string | null;
  productCount: number;
  subCategories: SubCategoryDto[];
}

export interface CategoryDeletionSelection {
  categoryIds: number[];
  subCategoryIds: number[];
}

export interface CategoryDeletionProductPreview {
  id: number;
  name: string;
}

export interface CategoryDeletionImpactDto {
  deletedCategoryIds: number[];
  cascadedSubCategoriesCount: number;
  standaloneDeletedSubCategoryIds: number[];
  exclusiveProductsCount: number;
  exclusiveProductsPreview: CategoryDeletionProductPreview[];
  multiCategoryProductsCount: number;
  subcategoryOnlyAffectedProductsCount: number;
}

export interface DeleteCategoriesResultDto {
  deletedCategoriesCount: number;
  deletedSubCategoriesCount: number;
  deletedProductsCount: number;
}

// Requests
export interface CreateCategoryRequest {
  name: string;
  slug: string;
  eyebrow: string;
  description: string;
  seoTitle: string | null;
  seoDescription: string | null;
}

export type UpdateCategoryRequest = CreateCategoryRequest;

export interface CreateSubCategoryRequest {
  name: string;
  slug: string;
  seoTitle: string | null;
  seoDescription: string | null;
}

// `categoryId` lets an update move the subcategory to another parent category.
export interface UpdateSubCategoryRequest extends CreateSubCategoryRequest {
  categoryId: number;
}

// A subcategory becomes a top-level category, so it needs the category-only fields.
export type PromoteSubCategoryRequest = CreateCategoryRequest;

// A category without subcategories becomes a subcategory of `targetCategoryId`.
export interface DemoteCategoryRequest extends CreateSubCategoryRequest {
  targetCategoryId: number;
}
