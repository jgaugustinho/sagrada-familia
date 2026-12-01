export type CatalogTagGroup = 'devotion' | 'seasonal' | 'collection' | 'custom';

export interface CatalogTag {
  id: string;
  name: string;
  slug: string;
  group: CatalogTagGroup;
}

export interface CatalogAttributeValue {
  id: string;
  label: string;
  slug: string;
  swatchHex?: string;
}

export interface CatalogAttribute {
  id: string;
  name: string;
  slug: string;
  values: CatalogAttributeValue[];
}

export const TAG_GROUP_LABELS: Record<CatalogTagGroup, string> = {
  devotion: 'Devoções',
  seasonal: 'Sazonalidade',
  collection: 'Coleções & Ocasiões',
  custom: 'Personalizadas'
};

export const CATEGORY_SKU_PREFIX: Record<string, string> = {
  'imagens': 'IMG',
  'tercos': 'TER',
  'biblias-e-livros': 'BIB',
  'decoracao': 'DEC',
  'camisetas': 'CAM',
  'acessorios': 'ACE',
  'velas': 'VEL',
  'presentes': 'PRE'
};

export const normalizeSearchText = ( value: string ): string => {
  return value
    .normalize( 'NFD' )
    .replace( /[\u0300-\u036f]/g, '' )
    .toLowerCase()
    .trim();
};

export const slugifyText = ( value: string ): string => {
  return normalizeSearchText( value )
    .replace( /&/g, 'e' )
    .replace( /[^a-z0-9]+/g, '-' )
    .replace( /^-+|-+$/g, '' );
};

export interface ResolvedAttributeEntry<TAssignment extends { attributeId: string; valueIds: string[] }> {
  assignment: TAssignment;
  attribute: CatalogAttribute;
  selectedValues: CatalogAttributeValue[];
}

export const filterCatalogAttributes = ( attributes: CatalogAttribute[], query: string ): CatalogAttribute[] => {
  const needle = normalizeSearchText( query );
  return attributes.filter( ( attr ) => !needle || normalizeSearchText( attr.name ).includes( needle ) );
};

export const findExactCatalogAttribute = ( attributes: CatalogAttribute[], query: string ): CatalogAttribute | undefined => {
  const trimmed = query.trim();
  if ( !trimmed ) {
    return undefined;
  }

  const targetSlug = slugifyText( trimmed );
  const normalized = normalizeSearchText( trimmed );
  return attributes.find( ( attr ) => attr.slug === targetSlug || normalizeSearchText( attr.name ) === normalized );
};

export const filterAvailableAttributeValues = (
  attribute: CatalogAttribute,
  selectedIds: string[],
  query: string
): CatalogAttributeValue[] => {
  const selectedSet = new Set( selectedIds );
  const needle = normalizeSearchText( query );

  return attribute.values.filter( ( val ) => {
    if ( selectedSet.has( val.id ) ) {
      return false;
    }

    return !needle || normalizeSearchText( val.label ).includes( needle );
  } );
};

export const findExactAttributeValue = ( attribute: CatalogAttribute, query: string ): CatalogAttributeValue | undefined => {
  const trimmed = query.trim();
  if ( !trimmed ) {
    return undefined;
  }

  const targetSlug = slugifyText( trimmed );
  const normalized = normalizeSearchText( trimmed );
  return attribute.values.find( ( val ) => val.slug === targetSlug || normalizeSearchText( val.label ) === normalized );
};

export const resolveAssignedAttributes = <TAssignment extends { attributeId: string; valueIds: string[] }>(
  assignments: TAssignment[],
  getAttributeById: ( id: string ) => CatalogAttribute | undefined
): ResolvedAttributeEntry<TAssignment>[] => {
  return assignments
    .map( ( assignment ) => {
      const attribute = getAttributeById( assignment.attributeId );
      if ( !attribute ) {
        return null;
      }

      const selectedValues = assignment.valueIds
        .map( ( valueId ) => attribute.values.find( ( val ) => val.id === valueId ) )
        .filter( ( val ): val is CatalogAttributeValue => val !== undefined );

      return {
        assignment,
        attribute,
        selectedValues
      };
    } )
    .filter( ( item ): item is ResolvedAttributeEntry<TAssignment> => item !== null );
};

export const toSkuSegment = ( value: string, maxLength = 6 ): string => {
  const normalized = value
    .normalize( 'NFD' )
    .replace( /[\u0300-\u036f]/g, '' )
    .toUpperCase()
    .replace( /[^A-Z0-9]+/g, '' );

  return normalized.slice( 0, maxLength ) || 'VAR';
};

const makeTag = ( name: string, group: CatalogTagGroup, slug?: string ): CatalogTag => {
  const resolvedSlug = slug ?? slugifyText( name );
  return {
    id: resolvedSlug,
    name,
    slug: resolvedSlug,
    group
  };
};

const makeAttrValue = ( attributeId: string, label: string, swatchHex?: string ): CatalogAttributeValue => {
  const slug = slugifyText( label );
  return {
    id: `${ attributeId }:${ slug }`,
    label,
    slug,
    swatchHex
  };
};

export const createInitialTags = (): CatalogTag[] => [
  // Seasonal
  makeTag( 'Natal', 'seasonal' ),
  makeTag( 'Páscoa', 'seasonal' ),
  makeTag( 'Quaresma', 'seasonal' ),
  makeTag( 'Advento', 'seasonal' ),
  makeTag( 'Dia das Mães', 'seasonal' ),

  // Devotions
  makeTag( 'Sagrada Família', 'devotion' ),
  makeTag( 'Nossa Senhora Aparecida', 'devotion' ),
  makeTag( 'Nossa Senhora das Graças', 'devotion' ),
  makeTag( 'Nossa Senhora de Fátima', 'devotion' ),
  makeTag( 'Nossa Senhora de Guadalupe', 'devotion' ),
  makeTag( 'São Bento', 'devotion' ),
  makeTag( 'São Miguel Arcanjo', 'devotion' ),
  makeTag( 'Santa Teresinha', 'devotion' ),
  makeTag( 'São José', 'devotion' ),
  makeTag( 'Sagrado Coração de Jesus', 'devotion' ),
  makeTag( 'Divino Espírito Santo', 'devotion' ),
  makeTag( 'Anjo da Guarda', 'devotion' ),
  makeTag( 'São Damião', 'devotion' ),

  // Collections & Occasions
  makeTag( 'Lançamento', 'collection' ),
  makeTag( 'Presente de Batismo', 'collection' ),
  makeTag( 'Primeira Eucaristia', 'collection' ),
  makeTag( 'Casamento', 'collection' ),
  makeTag( 'Mais Vendidos', 'collection' )
];

export const createInitialAttributes = (): CatalogAttribute[] => [
  {
    id: 'material',
    name: 'Material',
    slug: 'material',
    values: [
      makeAttrValue( 'material', 'Resina' ),
      makeAttrValue( 'material', 'Gesso' ),
      makeAttrValue( 'material', 'Madeira' ),
      makeAttrValue( 'material', 'Pó de Mármore' ),
      makeAttrValue( 'material', 'Cristal' ),
      makeAttrValue( 'material', 'Pérola' ),
      makeAttrValue( 'material', 'Hematita' ),
      makeAttrValue( 'material', 'Aço Inox' ),
      makeAttrValue( 'material', 'Porcelana' ),
      makeAttrValue( 'material', 'Algodão' ),
      makeAttrValue( 'material', 'Cera Natural' ),
      makeAttrValue( 'material', 'Couro Legítimo' ),
      makeAttrValue( 'material', 'Silicone' )
    ]
  },
  {
    id: 'tamanho',
    name: 'Tamanho',
    slug: 'tamanho',
    values: [
      makeAttrValue( 'tamanho', '15 cm' ),
      makeAttrValue( 'tamanho', '20 cm' ),
      makeAttrValue( 'tamanho', '25 cm' ),
      makeAttrValue( 'tamanho', '30 cm' ),
      makeAttrValue( 'tamanho', '35 cm' ),
      makeAttrValue( 'tamanho', '40 cm' ),
      makeAttrValue( 'tamanho', '50 cm' ),
      makeAttrValue( 'tamanho', 'P' ),
      makeAttrValue( 'tamanho', 'M' ),
      makeAttrValue( 'tamanho', 'G' ),
      makeAttrValue( 'tamanho', 'GG' ),
      makeAttrValue( 'tamanho', '17 cm (P/M)' ),
      makeAttrValue( 'tamanho', '19 cm (G)' ),
      makeAttrValue( 'tamanho', '45 cm' ),
      makeAttrValue( 'tamanho', '50 cm (Corrente)' )
    ]
  },
  {
    id: 'acabamento',
    name: 'Acabamento',
    slug: 'acabamento',
    values: [
      makeAttrValue( 'acabamento', 'Pintura Clássica', '#7A5B32' ),
      makeAttrValue( 'acabamento', 'Ouro Envelhecido', '#89692C' ),
      makeAttrValue( 'acabamento', 'Marfim Sacro', '#EDE6D6' ),
      makeAttrValue( 'acabamento', 'Policromia Artesanal', '#9A6B42' ),
      makeAttrValue( 'acabamento', 'Filetes em Ouro', '#C8A45D' ),
      makeAttrValue( 'acabamento', 'Acabamento Perolado', '#F3EFE6' ),
      makeAttrValue( 'acabamento', 'Branco Provençal', '#F7F5F0' ),
      makeAttrValue( 'acabamento', 'Dourado Antigo', '#B38E43' ),
      makeAttrValue( 'acabamento', 'Moldura Dourada', '#AA873F' ),
      makeAttrValue( 'acabamento', 'Moldura Carvalho', '#8C6239' ),
      makeAttrValue( 'acabamento', 'Imbuia Escura', '#4A3121' ),
      makeAttrValue( 'acabamento', 'Nogueira Clara', '#9C734B' ),
      makeAttrValue( 'acabamento', 'Pérola Branca', '#FAF8F2' ),
      makeAttrValue( 'acabamento', 'Cristal Champagne', '#E6D6B8' )
    ]
  },
  {
    id: 'cor',
    name: 'Cor',
    slug: 'cor',
    values: [
      makeAttrValue( 'cor', 'Azul Celeste', '#92B7D3' ),
      makeAttrValue( 'cor', 'Rosa Nude', '#DFB8B4' ),
      makeAttrValue( 'cor', 'Azul Pastel', '#AFCBE0' ),
      makeAttrValue( 'cor', 'Rosa Claro', '#ECC8C9' ),
      makeAttrValue( 'cor', 'Marrom Café', '#4E3629' ),
      makeAttrValue( 'cor', 'Off-White', '#F5F2EB' ),
      makeAttrValue( 'cor', 'Bordô Litúrgico', '#6D232A' ),
      makeAttrValue( 'cor', 'Preto', '#24211E' ),
      makeAttrValue( 'cor', 'Couro Caramelo', '#A6693B' ),
      makeAttrValue( 'cor', 'Couro Tabaco', '#593A27' )
    ]
  },
  {
    id: 'aroma',
    name: 'Aroma',
    slug: 'aroma',
    values: [
      makeAttrValue( 'aroma', 'Mirra & Incenso' ),
      makeAttrValue( 'aroma', 'Lavanda Suave' ),
      makeAttrValue( 'aroma', 'Sem Perfume' )
    ]
  },
  {
    id: 'kit',
    name: 'Kit / Embalagem',
    slug: 'kit',
    values: [
      makeAttrValue( 'kit', 'Unitário' ),
      makeAttrValue( 'kit', 'Kit 10 un.' ),
      makeAttrValue( 'kit', 'Kit 20 un.' ),
      makeAttrValue( 'kit', 'Kit 30 un.' )
    ]
  }
];
