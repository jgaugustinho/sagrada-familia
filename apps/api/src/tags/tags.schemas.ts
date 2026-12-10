import { normalizeCatalogSearchText, TAG_ALIAS_MAX_LENGTH, TAG_ALIASES_MAX_COUNT, TAG_GROUPS, TAG_NAME_MAX_LENGTH, TAG_SEO_DESCRIPTION_MAX_LENGTH, TAG_SEO_TITLE_MAX_LENGTH, TAG_SLUG_MAX_LENGTH, TAG_SLUG_REGEX } from '@sagrada-familia/contracts';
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

const tagSeoTitleSchema = createOptionalNullableTextSchema( TAG_SEO_TITLE_MAX_LENGTH );
const tagSeoDescriptionSchema = createOptionalNullableTextSchema( TAG_SEO_DESCRIPTION_MAX_LENGTH );

const tagNameSchema = z.string().trim().min( 1 ).max( TAG_NAME_MAX_LENGTH );

const tagSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min( 1 )
  .max( TAG_SLUG_MAX_LENGTH )
  .regex( TAG_SLUG_REGEX, 'Slug must contain only lowercase letters, numbers, and hyphens' );

const tagGroupSchema = z.enum( TAG_GROUPS );

const tagAliasesSchema = z
  .array( z.string().trim().min( 1 ).max( TAG_ALIAS_MAX_LENGTH ) )
  .max( TAG_ALIASES_MAX_COUNT )
  .default( [] )
  .transform( ( aliases ) => {
    const seen = new Set<string>();
    const deduplicated: string[] = [];

    for ( const alias of aliases ) {
      const canonical = normalizeCatalogSearchText( alias );
      if ( !canonical || seen.has( canonical ) ) {
        continue;
      }

      seen.add( canonical );
      deduplicated.push( alias );
    }

    return deduplicated;
  } );

export const createTagSchema = z.object( {
  name: tagNameSchema,
  slug: tagSlugSchema,
  group: tagGroupSchema,
  aliases: tagAliasesSchema,
  seoTitle: tagSeoTitleSchema,
  seoDescription: tagSeoDescriptionSchema
} );

export const updateTagSchema = createTagSchema;

export const deleteTagsSchema = z.object( {
  ids: z.array( z.number().int().positive() ).min( 1, 'At least one tag ID is required' )
} );
