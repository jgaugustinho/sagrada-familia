import { PRODUCT_IMAGE_FILE_SLUG_MAX_LENGTH, PRODUCT_IMAGE_MAX_WIDTH, PRODUCT_IMAGE_MIN_WIDTH } from '@sagrada-familia/contracts';
import { z } from 'zod';
import { ORIGINAL_KEY_REGEX, STORAGE_PREFIX_REGEX } from './storage-keys.js';

const MAX_IMAGE_WIDTHS = 8;

export const imageWidthsSchema = z
  .array( z.number().int().min( PRODUCT_IMAGE_MIN_WIDTH ).max( PRODUCT_IMAGE_MAX_WIDTH ) )
  .min( 1 )
  .max( MAX_IMAGE_WIDTHS )
  .transform( ( widths ) => [ ...new Set( widths ) ].sort( ( a, b ) => a - b ) );

export const uploadProductImageBodySchema = z.object( {
  fileSlug: z.string().trim().max( PRODUCT_IMAGE_FILE_SLUG_MAX_LENGTH ).optional()
} );

export const cleanupStagedImageSchema = z.object( {
  storagePrefix: z.string().regex( STORAGE_PREFIX_REGEX ),
  widths: imageWidthsSchema,
  originalKey: z.string().regex( ORIGINAL_KEY_REGEX ).nullish()
} );

export type UploadProductImageBodyInput = z.infer<typeof uploadProductImageBodySchema>;
export type CleanupStagedImageInput = z.infer<typeof cleanupStagedImageSchema>;
