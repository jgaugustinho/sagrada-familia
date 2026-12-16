import { PRODUCT_LONG_DESCRIPTION_MAX_LENGTH, type AiSuggestedCategoriesResult, type AiSuggestedExistingCategory, type AiSuggestedNewCategory, type CategoryDto, type ProductCategoryAssignmentDto } from '@sagrada-familia/contracts';
import type { RawAiCategoriesOutput } from './product-ai.schemas.js';

const ALLOWED_TIPTAP_TAGS = new Set( [ 'p', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'strong', 'em', 'u' ] );
const ALLOWED_VOID_TAGS = new Set( [ 'br', 'hr' ] );
const TAG_REMAP: Record<string, string> = {
  b: 'strong',
  i: 'em'
};

export function clampPlainText( text: string, maxLength: number ): string {
  const normalized = text.trim().replace( /\s+/g, ' ' );
  if ( normalized.length <= maxLength ) {
    return normalized;
  }

  return `${ normalized.slice( 0, maxLength - 1 ).trimEnd() }…`;
}

export function sanitizeTipTapHtml( html: string ): string {
  let cleaned = html
    .replace( /<!--[\s\S]*?-->/g, '' )
    .replace( /<\s*(script|style|iframe|object|embed|svg)\b[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, '' )
    .replace( /<\s*(script|style|iframe|object|embed|svg)\b[^>]*>[\s\S]*$/gi, '' );

  cleaned = cleaned.replace( /<\s*(\/?)\s*([a-zA-Z0-9-]+)(?:\s+[^>]*)?\s*\/?>/g, ( _match, slash: string, rawTag: string ) => {
    const lowerTag = rawTag.toLowerCase();
    const mappedTag = TAG_REMAP[ lowerTag ] ?? lowerTag;
    const isClosing = slash === '/';

    if ( ALLOWED_VOID_TAGS.has( mappedTag ) ) {
      return isClosing ? '' : `<${ mappedTag }>`;
    }

    if ( !ALLOWED_TIPTAP_TAGS.has( mappedTag ) ) {
      return '';
    }

    return isClosing ? `</${ mappedTag }>` : `<${ mappedTag }>`;
  } );

  const trimmed = cleaned.trim();
  if ( trimmed.length <= PRODUCT_LONG_DESCRIPTION_MAX_LENGTH ) {
    return trimmed;
  }

  return trimmed.slice( 0, PRODUCT_LONG_DESCRIPTION_MAX_LENGTH ).trimEnd();
}

export function normalizeSuggestedCategories(
  raw: RawAiCategoriesOutput,
  availableCategories: readonly CategoryDto[]
): AiSuggestedCategoriesResult {
  const categoryById = new Map<number, CategoryDto>(
    availableCategories.map( ( category ) => [ category.id, category ] )
  );
  const existingCategoryNames = new Set(
    availableCategories
      .flatMap( ( category ) => [ category.name, ...category.subCategories.map( ( sub ) => sub.name ) ] )
      .map( ( name ) => name.trim().toLowerCase() )
  );

  interface ValidEntry {
    category: CategoryDto;
    subCategories: CategoryDto[ 'subCategories' ];
    requestedPrimary: boolean;
    requestedPrimarySubId: number | null;
  }

  const validEntries: ValidEntry[] = [];
  const seenCategoryIds = new Set<number>();

  for ( const item of raw.existing ) {
    if ( seenCategoryIds.has( item.categoryId ) ) {
      continue;
    }

    const catalogCategory = categoryById.get( item.categoryId );
    if ( !catalogCategory ) {
      continue;
    }

    seenCategoryIds.add( catalogCategory.id );

    const subById = new Map( catalogCategory.subCategories.map( ( sub ) => [ sub.id, sub ] ) );
    const seenSubIds = new Set<number>();
    const validSubs: CategoryDto[ 'subCategories' ] = [];

    for ( const subId of item.subCategoryIds ) {
      if ( seenSubIds.has( subId ) ) {
        continue;
      }

      const catalogSub = subById.get( subId );
      if ( catalogSub ) {
        seenSubIds.add( subId );
        validSubs.push( catalogSub );
      }
    }

    validEntries.push( {
      category: catalogCategory,
      subCategories: validSubs,
      requestedPrimary: item.isPrimary,
      requestedPrimarySubId: item.primarySubCategoryId
    } );
  }

  let primaryIndex = validEntries.findIndex( ( entry ) => entry.requestedPrimary );
  if ( primaryIndex === -1 && validEntries.length > 0 ) {
    primaryIndex = 0;
  }

  const assignments: ProductCategoryAssignmentDto[] = [];
  const existing: AiSuggestedExistingCategory[] = [];

  validEntries.forEach( ( entry, index ) => {
    const isPrimary = index === primaryIndex;
    const subCategoryIds = entry.subCategories.map( ( sub ) => sub.id );
    const hasSubCategories = subCategoryIds.length > 0;

    // Enforce the leaf-primary rule: a parent category with selected subcategories
    // must select one of those subcategories as primarySubCategoryId.
    let primarySubCategoryId: number | null = null;
    if ( isPrimary && hasSubCategories ) {
      primarySubCategoryId = entry.requestedPrimarySubId !== null && subCategoryIds.includes( entry.requestedPrimarySubId )
        ? entry.requestedPrimarySubId
        : subCategoryIds[ 0 ]!;
    }

    assignments.push( {
      categoryId: entry.category.id,
      isPrimary,
      subCategoryIds,
      primarySubCategoryId
    } );

    existing.push( {
      categoryId: entry.category.id,
      categoryName: entry.category.name,
      isPrimaryParent: isPrimary && !hasSubCategories,
      subCategories: entry.subCategories.map( ( sub ) => ( {
        id: sub.id,
        name: sub.name,
        isPrimary: isPrimary && primarySubCategoryId === sub.id
      } ) )
    } );
  } );

  const seenNewNames = new Set<string>();
  const newCategories: AiSuggestedNewCategory[] = [];

  for ( const item of raw.newCategories ) {
    const cleanName = item.name.trim();
    if ( !cleanName ) {
      continue;
    }

    const dedupeKey = cleanName.toLowerCase();
    if ( seenNewNames.has( dedupeKey ) || existingCategoryNames.has( dedupeKey ) ) {
      continue;
    }

    seenNewNames.add( dedupeKey );
    const cleanParent = item.parentCategoryName?.trim() || '';
    newCategories.push( cleanParent ? { name: cleanName, parentCategoryName: cleanParent } : { name: cleanName } );
  }

  return {
    assignments,
    existing,
    newCategories
  };
}
