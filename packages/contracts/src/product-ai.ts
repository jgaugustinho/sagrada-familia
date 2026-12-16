import type { ProductCategoryAssignmentDto } from './products.js';

export const PRODUCT_AI_ADDITIONAL_INFO_MAX_LENGTH = 1000;
export const PRODUCT_AI_MAX_REFERENCE_IMAGES = 3;
export const PRODUCT_AI_FIELDS = [ 'shortDescription', 'longDescriptionHtml', 'seoTitle', 'seoDescription', 'categories' ] as const;

export type AiFieldKey = ( typeof PRODUCT_AI_FIELDS )[ number ];
export type AiFieldSelection = Record<AiFieldKey, boolean>;
export type AiGeneratedFieldFlags = Record<AiFieldKey, boolean>;

export interface AiSuggestedExistingSubCategory {
  id: number;
  name: string;
  isPrimary: boolean;
}

export interface AiSuggestedExistingCategory {
  categoryId: number;
  categoryName: string;
  subCategories: AiSuggestedExistingSubCategory[];
  isPrimaryParent: boolean;
}

export interface AiSuggestedNewCategory {
  name: string;
  parentCategoryName?: string;
}

export interface AiSuggestedCategoriesResult {
  assignments: ProductCategoryAssignmentDto[];
  existing: AiSuggestedExistingCategory[];
  newCategories: AiSuggestedNewCategory[];
}

export interface GenerateProductAiResponseDto {
  shortDescription?: string;
  longDescriptionHtml?: string;
  seoTitle?: string;
  seoDescription?: string;
  categories?: AiSuggestedCategoriesResult;
}

export type AiApplyFieldPayload =
  | { field: 'shortDescription'; value: string }
  | { field: 'longDescriptionHtml'; value: string }
  | { field: 'seoTitle'; value: string }
  | { field: 'seoDescription'; value: string }
  | { field: 'categories'; value: ProductCategoryAssignmentDto[] };

export function createDefaultAiFieldSelection(): AiFieldSelection {
  return {
    shortDescription: true,
    longDescriptionHtml: true,
    seoTitle: true,
    seoDescription: true,
    categories: true
  };
}

export function createEmptyAiGeneratedFlags(): AiGeneratedFieldFlags {
  return {
    shortDescription: false,
    longDescriptionHtml: false,
    seoTitle: false,
    seoDescription: false,
    categories: false
  };
}
