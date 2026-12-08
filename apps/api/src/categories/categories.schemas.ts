import { CATEGORY_DESCRIPTION_MAX_LENGTH, CATEGORY_EYEBROW_MAX_LENGTH, CATEGORY_NAME_MAX_LENGTH, CATEGORY_SEO_DESCRIPTION_MAX_LENGTH, CATEGORY_SEO_TITLE_MAX_LENGTH, CATEGORY_SLUG_MAX_LENGTH, CATEGORY_SLUG_REGEX } from '@sagrada-familia/contracts';
import { z } from 'zod';

export const positiveIntIdSchema = z.coerce.number().int().positive();

const createOptionalNullableTextSchema = ( maxLength: number ) => (
  z
    .string()
    .trim()
    .max( maxLength )
    .nullish()
    .transform( ( value ) => ( value && value.length > 0 ? value : null ) )
);

const categorySeoTitleSchema = createOptionalNullableTextSchema( CATEGORY_SEO_TITLE_MAX_LENGTH );
const categorySeoDescriptionSchema = createOptionalNullableTextSchema( CATEGORY_SEO_DESCRIPTION_MAX_LENGTH );

const categoryNameSchema = z.string().trim().min( 1 ).max( CATEGORY_NAME_MAX_LENGTH );

const categorySlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min( 1 )
  .max( CATEGORY_SLUG_MAX_LENGTH )
  .regex( CATEGORY_SLUG_REGEX, 'Slug must contain only lowercase letters, numbers, and hyphens' );

const categoryEyebrowSchema = z.string().trim().min( 1 ).max( CATEGORY_EYEBROW_MAX_LENGTH );

const categoryDescriptionSchema = z.string().trim().min( 1 ).max( CATEGORY_DESCRIPTION_MAX_LENGTH );

export const createCategorySchema = z.object( {
  name: categoryNameSchema,
  slug: categorySlugSchema,
  eyebrow: categoryEyebrowSchema,
  description: categoryDescriptionSchema,
  seoTitle: categorySeoTitleSchema,
  seoDescription: categorySeoDescriptionSchema
} );

export const updateCategorySchema = createCategorySchema;

export const createSubCategorySchema = z.object( {
  name: categoryNameSchema,
  slug: categorySlugSchema,
  seoTitle: categorySeoTitleSchema,
  seoDescription: categorySeoDescriptionSchema
} );

export const updateSubCategorySchema = createSubCategorySchema.extend( {
  categoryId: z.number().int().positive()
} );

export const promoteSubCategorySchema = createCategorySchema;

export const demoteCategorySchema = createSubCategorySchema.extend( {
  targetCategoryId: z.number().int().positive()
} );

export const categoryDeletionSelectionSchema = z
  .object( {
    categoryIds: z.array( z.number().int().positive() ).default( [] ),
    subCategoryIds: z.array( z.number().int().positive() ).default( [] )
  } )
  .refine(
    ( value ) => value.categoryIds.length > 0 || value.subCategoryIds.length > 0,
    'At least one category or subcategory ID is required'
  );
