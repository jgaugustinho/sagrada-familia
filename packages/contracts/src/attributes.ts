// Validation constants shared by the API (Zod schemas) and the admin forms.
export const ATTRIBUTE_NAME_MAX_LENGTH = 60;
export const ATTRIBUTE_SLUG_MAX_LENGTH = 80;
export const ATTRIBUTE_VALUE_MAX_LENGTH = 60;
export const ATTRIBUTE_VALUES_MAX_COUNT = 50;
export const ATTRIBUTE_UNIT_MAX_LENGTH = 20;
export const ATTRIBUTE_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const ATTRIBUTE_TYPES = [ 'options', 'free_text', 'numeric', 'boolean' ] as const;
export type AttributeType = ( typeof ATTRIBUTE_TYPES )[ number ];

// Responses
export interface AttributeDto {
  id: number;
  name: string;
  slug: string;
  type: AttributeType;
  values: string[];
  unit: string | null;
  isFilterable: boolean;
  productAttributeCount: number;
  variantProductCount: number;
  productCount: number;
  lockedVariantValues: string[];
}

export interface AttributeProductPreview {
  id: number;
  name: string;
}

export interface BlockedVariantAttributeDto {
  id: number;
  name: string;
  variantProductCount: number;
  productsPreview: AttributeProductPreview[];
}

export interface AttributeDeletionImpactDto {
  deletableIds: number[];
  blockedAttributes: BlockedVariantAttributeDto[];
  affectedProductAttributesCount: number;
}

export interface BlockedVariantValueDto {
  value: string;
  variantProductCount: number;
  productsPreview: AttributeProductPreview[];
}

export interface AttributeUpdateImpactDto {
  affectedProductsCount: number;
  productAttributeCount: number;
  variantProductCount: number;
  removedValues: string[];
  productsLosingValuesCount: number;
  blockedVariantValues: BlockedVariantValueDto[];
}

export interface DeleteAttributesResultDto {
  deletedCount: number;
}

// Requests
export interface CreateAttributeRequest {
  name: string;
  slug: string;
  type: AttributeType;
  values: string[];
  unit: string | null;
  isFilterable: boolean;
}

// `type` is immutable after creation and omitted from update payloads.
export interface UpdateAttributeRequest {
  name: string;
  slug: string;
  values: string[];
  unit: string | null;
  isFilterable: boolean;
}

export interface AttributeUpdateImpactRequest {
  values: string[];
}

export interface DeleteAttributesRequest {
  ids: number[];
}
