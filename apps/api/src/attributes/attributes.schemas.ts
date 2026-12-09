import { ATTRIBUTE_NAME_MAX_LENGTH, ATTRIBUTE_SLUG_MAX_LENGTH, ATTRIBUTE_SLUG_REGEX, ATTRIBUTE_TYPES, ATTRIBUTE_UNIT_MAX_LENGTH, ATTRIBUTE_VALUE_MAX_LENGTH, ATTRIBUTE_VALUES_MAX_COUNT, normalizeBasicSearchText, type AttributeType } from '@sagrada-familia/contracts';
import { z } from 'zod';

export const positiveIntIdSchema = z.coerce.number().int().positive();

const attributeNameSchema = z.string().trim().min( 1 ).max( ATTRIBUTE_NAME_MAX_LENGTH );

const attributeSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min( 1 )
  .max( ATTRIBUTE_SLUG_MAX_LENGTH )
  .regex( ATTRIBUTE_SLUG_REGEX, 'Slug must contain only lowercase letters, numbers, and hyphens' );

const attributeTypeSchema = z.enum( ATTRIBUTE_TYPES );

const attributeValuesInputSchema = z
  .array( z.string().trim().min( 1 ).max( ATTRIBUTE_VALUE_MAX_LENGTH ) )
  .max( ATTRIBUTE_VALUES_MAX_COUNT )
  .default( [] );

const attributeUnitInputSchema = z
  .union( [ z.string().trim().max( ATTRIBUTE_UNIT_MAX_LENGTH ), z.null() ] )
  .optional()
  .default( null )
  .transform( ( value ) => ( value && value.length > 0 ? value : null ) );

export interface NormalizedAttributeTypeFields {
  values: string[];
  unit: string | null;
  isFilterable: boolean;
}

export type AttributeTypeValidationResult =
  | { ok: true; data: NormalizedAttributeTypeFields }
  | { ok: false; field: 'values' | 'unit' | 'isFilterable'; message: string };

export function deduplicateAttributeValues( values: readonly string[] ): string[] {
  const seen = new Set<string>();
  const deduplicated: string[] = [];

  for ( const raw of values ) {
    const trimmed = raw.trim();
    const canonical = normalizeBasicSearchText( trimmed );
    if ( !canonical || seen.has( canonical ) ) {
      continue;
    }

    seen.add( canonical );
    deduplicated.push( trimmed );
  }

  return deduplicated;
}

export function validateAndNormalizeAttributeTypeFields(
  type: AttributeType,
  rawValues: readonly string[],
  rawUnit: string | null,
  isFilterable: boolean
): AttributeTypeValidationResult {
  switch ( type ) {
    case 'options': {
      const deduplicated = deduplicateAttributeValues( rawValues );
      if ( deduplicated.length === 0 ) {
        return { ok: false, field: 'values', message: 'Options attributes require at least one predefined value' };
      }

      if ( rawUnit !== null ) {
        return { ok: false, field: 'unit', message: 'Options attributes cannot have a unit' };
      }

      return { ok: true, data: { values: deduplicated, unit: null, isFilterable } };
    }

    case 'free_text': {
      if ( rawValues.length > 0 ) {
        return { ok: false, field: 'values', message: 'Free-text attributes cannot have predefined values' };
      }

      if ( rawUnit !== null ) {
        return { ok: false, field: 'unit', message: 'Free-text attributes cannot have a unit' };
      }

      if ( isFilterable ) {
        return { ok: false, field: 'isFilterable', message: 'Free-text attributes cannot be filterable' };
      }

      return { ok: true, data: { values: [], unit: null, isFilterable: false } };
    }

    case 'numeric': {
      if ( rawValues.length > 0 ) {
        return { ok: false, field: 'values', message: 'Numeric attributes cannot have predefined values' };
      }

      return { ok: true, data: { values: [], unit: rawUnit, isFilterable } };
    }

    case 'boolean': {
      if ( rawValues.length !== 2 ) {
        return { ok: false, field: 'values', message: 'Boolean attributes require exactly two labels' };
      }

      const first = rawValues[ 0 ]!.trim();
      const second = rawValues[ 1 ]!.trim();
      if ( !first || !second || normalizeBasicSearchText( first ) === normalizeBasicSearchText( second ) ) {
        return { ok: false, field: 'values', message: 'Boolean labels must be distinct' };
      }

      if ( rawUnit !== null ) {
        return { ok: false, field: 'unit', message: 'Boolean attributes cannot have a unit' };
      }

      return { ok: true, data: { values: [ first, second ], unit: null, isFilterable } };
    }
  }
}

export const createAttributeSchema = z
  .object( {
    name: attributeNameSchema,
    slug: attributeSlugSchema,
    type: attributeTypeSchema,
    values: attributeValuesInputSchema,
    unit: attributeUnitInputSchema,
    isFilterable: z.boolean().default( true )
  } )
  .transform( ( data, ctx ) => {
    const result = validateAndNormalizeAttributeTypeFields(
      data.type,
      data.values,
      data.unit,
      data.isFilterable
    );

    if ( !result.ok ) {
      ctx.addIssue( {
        code: 'custom',
        path: [ result.field ],
        message: result.message
      } );
      return z.NEVER;
    }

    return {
      name: data.name,
      slug: data.slug,
      type: data.type,
      values: result.data.values,
      unit: result.data.unit,
      isFilterable: result.data.isFilterable
    };
  } );

// `type` is immutable after creation; `strictObject` rejects any payload attempting to send it.
export const updateAttributeSchema = z.strictObject( {
  name: attributeNameSchema,
  slug: attributeSlugSchema,
  values: attributeValuesInputSchema,
  unit: attributeUnitInputSchema,
  isFilterable: z.boolean()
} );

export const attributeUpdateImpactSchema = z.object( {
  values: attributeValuesInputSchema
} );

export const deleteAttributesSchema = z.object( {
  ids: z.array( z.number().int().positive() ).min( 1, 'At least one attribute ID is required' )
} );
