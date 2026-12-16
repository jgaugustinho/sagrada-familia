import { PRODUCT_AI_ADDITIONAL_INFO_MAX_LENGTH, PRODUCT_AI_FIELDS, PRODUCT_AI_MAX_REFERENCE_IMAGES, PRODUCT_NAME_MAX_LENGTH, type AiFieldKey, type AiFieldSelection } from '@sagrada-familia/contracts';
import { z } from 'zod';

function parseJsonIntoSchema<TSchema extends z.ZodType>( schema: TSchema ) {
  return z.string().transform( ( raw, ctx ): z.infer<TSchema> => {
    let parsed: unknown;
    try {
      parsed = JSON.parse( raw );
    } catch {
      ctx.addIssue( {
        code: 'custom',
        message: 'Invalid JSON payload'
      } );
      return z.NEVER;
    }

    const result = schema.safeParse( parsed );
    if ( !result.success ) {
      for ( const issue of result.error.issues ) {
        ctx.addIssue( {
          code: 'custom',
          message: issue.message,
          path: issue.path
        } );
      }
      return z.NEVER;
    }

    return result.data;
  } );
}

export const aiFieldSelectionSchema = z
  .object( {
    shortDescription: z.boolean(),
    longDescriptionHtml: z.boolean(),
    seoTitle: z.boolean(),
    seoDescription: z.boolean(),
    categories: z.boolean()
  } )
  .refine( ( fields ) => Object.values( fields ).some( Boolean ), {
    message: 'Selecione ao menos um campo para gerar.'
  } );

const persistedImageIdsArraySchema = z
  .array( z.number().int().positive() )
  .max( PRODUCT_AI_MAX_REFERENCE_IMAGES )
  .transform( ( ids ) => [ ...new Set( ids ) ] );

export const generateProductAiBodySchema = z.object( {
  productName: z.string().trim().min( 1 ).max( PRODUCT_NAME_MAX_LENGTH ),
  additionalInfo: z.string().max( PRODUCT_AI_ADDITIONAL_INFO_MAX_LENGTH ).default( '' ),
  fields: parseJsonIntoSchema( aiFieldSelectionSchema ),
  persistedImageIds: parseJsonIntoSchema( persistedImageIdsArraySchema ).default( [] )
} );

export type GenerateProductAiBodyInput = z.infer<typeof generateProductAiBodySchema>;

const rawAiCategoriesSchema = z.object( {
  existing: z.array( z.object( {
    categoryId: z.number().int(),
    subCategoryIds: z.array( z.number().int() ),
    isPrimary: z.boolean(),
    primarySubCategoryId: z.number().int().nullable()
  } ) ),
  newCategories: z.array( z.object( {
    name: z.string(),
    parentCategoryName: z.string().nullable()
  } ) )
} );

// Length limits are applied after parsing (see buildSanitizedResponse), so the model is never rejected for a long text.
const aiOutputSchema = z.object( {
  shortDescription: z.string(),
  longDescriptionHtml: z.string(),
  seoTitle: z.string(),
  seoDescription: z.string(),
  categories: rawAiCategoriesSchema
} );

export type RawAiCategoriesOutput = z.infer<typeof rawAiCategoriesSchema>;
export type ParsedAiOutput = Partial<z.infer<typeof aiOutputSchema>>;

export function buildAiOutputSchema( selectedFields: AiFieldSelection ): z.ZodType<ParsedAiOutput> {
  const mask: Partial<Record<AiFieldKey, true>> = {};
  for ( const key of PRODUCT_AI_FIELDS ) {
    if ( selectedFields[ key ] ) {
      mask[ key ] = true;
    }
  }

  return aiOutputSchema.pick( mask );
}
