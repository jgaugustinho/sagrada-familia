export function normalizeBasicSearchText( value: string ): string {
  return value
    .normalize( 'NFD' )
    .replace( /[\u0300-\u036f]/g, '' )
    .toLowerCase()
    .trim();
}

export function slugifyText( value: string ): string {
  return normalizeBasicSearchText( value )
    .replace( /&/g, 'e' )
    .replace( /[^a-z0-9]+/g, '-' )
    .replace( /^-+|-+$/g, '' );
}

export function toSkuSegment( value: string, maxLength = 6 ): string {
  const normalized = value
    .normalize( 'NFD' )
    .replace( /[\u0300-\u036f]/g, '' )
    .toUpperCase()
    .replace( /[^A-Z0-9]+/g, '' );

  return normalized.slice( 0, maxLength ) || 'VAR';
}

export function normalizeCatalogSearchText( value: string ): string {
  return normalizeBasicSearchText( value )
    .replace( /[./_-]+/g, ' ' )
    .replace( /\s+/g, ' ' )
    .trim()
    .replace( /\bn\s+sra\b/g, 'nossa senhora' )
    .replace( /\bnsra\b/g, 'nossa senhora' )
    .replace( /\bn\s+sr\b/g, 'nosso senhor' )
    .replace( /\bn\s+s\b/g, 'nossa senhora' )
    .replace( /\bns\b/g, 'nossa senhora' )
    .replace( /\bsta\b/g, 'santa' )
    .replace( /\bsto\b/g, 'santo' )
    .replace( /(^|\s)s(?=\s+[a-z])/g, '$1sao' );
}

export function matchesCatalogSearch( text: string, query: string ): boolean {
  const basicQuery = normalizeBasicSearchText( query );
  if ( !basicQuery ) {
    return true;
  }

  if ( normalizeBasicSearchText( text ).includes( basicQuery ) ) {
    return true;
  }

  const canonicalQuery = normalizeCatalogSearchText( query );
  if ( !canonicalQuery ) {
    return false;
  }

  return normalizeCatalogSearchText( text ).includes( canonicalQuery );
}
