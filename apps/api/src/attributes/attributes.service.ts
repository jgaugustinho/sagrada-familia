import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { isUniqueViolation } from '../prisma/pg-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { deduplicateAttributeValues, validateAndNormalizeAttributeTypeFields } from './attributes.schemas.js';
import type { AttributeDeletionImpactDto, AttributeDto, AttributeProductPreview, AttributeType, AttributeUpdateImpactDto, AttributeUpdateImpactRequest, BlockedVariantAttributeDto, BlockedVariantValueDto, CreateAttributeRequest, DeleteAttributesRequest, DeleteAttributesResultDto, UpdateAttributeRequest } from '@sagrada-familia/contracts';

type PrismaOrm = PrismaService[ 'db' ][ 'orm' ];

interface AttributeRow {
  id: number;
  name: string;
  slug: string;
  type: AttributeType;
  values: readonly string[];
  unit: string | null;
  isFilterable: boolean;
}

interface AttributeUsageStats {
  productAttributeIds: Set<number>;
  variantProductIds: Set<number>;
  lockedVariantValues: Set<string>;
}

const PRODUCT_PREVIEW_LIMIT = 3;

function recordVariantUsage(
  stats: AttributeUsageStats,
  row: { textValue: string | null; variant: { productId: number } | null }
): void {
  if ( row.variant ) {
    stats.variantProductIds.add( row.variant.productId );
  }
  if ( row.textValue !== null && row.textValue.trim().length > 0 ) {
    stats.lockedVariantValues.add( row.textValue );
  }
}

function toAttributeDto( row: AttributeRow, stats?: AttributeUsageStats ): AttributeDto {
  const productAttributeIds = stats?.productAttributeIds ?? new Set<number>();
  const variantProductIds = stats?.variantProductIds ?? new Set<number>();
  const unionIds = new Set<number>( [ ...productAttributeIds, ...variantProductIds ] );
  const lockedVariantValues = row.type === 'options' && stats
    ? Array.from( stats.lockedVariantValues ).sort( ( a, b ) => a.localeCompare( b, 'pt-BR' ) )
    : [];

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    type: row.type,
    values: [ ...row.values ],
    unit: row.unit,
    isFilterable: row.isFilterable,
    productAttributeCount: productAttributeIds.size,
    variantProductCount: variantProductIds.size,
    productCount: unionIds.size,
    lockedVariantValues
  };
}

@Injectable()
export class AttributesService {
  constructor( private readonly prisma: PrismaService ) { }

  async findAll(): Promise<AttributeDto[]> {
    const [ rows, productAssignments, variantAssignments ] = await Promise.all( [
      this.prisma.db.orm.public.Attribute
        .orderBy( ( a ) => a.name.asc() )
        .all(),
      this.prisma.db.orm.public.ProductAttributeValue
        .select( 'attributeId', 'productId' )
        .all(),
      this.prisma.db.orm.public.ProductVariantAttributeValue
        .select( 'attributeId', 'textValue' )
        .include( 'variant', ( v ) => v.select( 'productId' ) )
        .all()
    ] );

    const statsByAttrId = new Map<number, AttributeUsageStats>();
    const ensureStats = ( attributeId: number ): AttributeUsageStats => {
      let stats = statsByAttrId.get( attributeId );
      if ( !stats ) {
        stats = {
          productAttributeIds: new Set<number>(),
          variantProductIds: new Set<number>(),
          lockedVariantValues: new Set<string>()
        };
        statsByAttrId.set( attributeId, stats );
      }
      return stats;
    };

    for ( const row of productAssignments ) {
      ensureStats( row.attributeId ).productAttributeIds.add( row.productId );
    }

    for ( const row of variantAssignments ) {
      recordVariantUsage( ensureStats( row.attributeId ), row );
    }

    return rows.map( ( attr ) => toAttributeDto( attr, statsByAttrId.get( attr.id ) ) );
  }

  async createAttribute( input: CreateAttributeRequest ): Promise<AttributeDto> {
    try {
      const created = await this.prisma.db.orm.public.Attribute.create( {
        name: input.name,
        slug: input.slug,
        type: input.type,
        values: input.values,
        unit: input.unit,
        isFilterable: input.isFilterable
      } );

      return toAttributeDto( created );
    } catch ( error ) {
      if ( isUniqueViolation( error ) ) {
        throw new ConflictException( 'An attribute with this slug already exists' );
      }
      throw error;
    }
  }

  async analyzeUpdateImpact( id: number, input: AttributeUpdateImpactRequest ): Promise<AttributeUpdateImpactDto> {
    const existing = await this.prisma.db.orm.public.Attribute.first( { id } );
    if ( !existing ) {
      throw new NotFoundException( 'Attribute not found' );
    }

    const [ productAssignments, variantAssignments ] = await Promise.all( [
      this.prisma.db.orm.public.ProductAttributeValue
        .where( { attributeId: id } )
        .select( 'productId', 'textValues' )
        .all(),
      this.prisma.db.orm.public.ProductVariantAttributeValue
        .where( { attributeId: id } )
        .select( 'textValue' )
        .include( 'variant', ( v ) => v.select( 'productId' ) )
        .all()
    ] );

    const productAttrIds = new Set( productAssignments.map( ( row ) => row.productId ) );
    const variantProductIds = new Set<number>();
    const productIdsByTextValue = new Map<string, Set<number>>();

    for ( const row of variantAssignments ) {
      const productId = row.variant?.productId;
      if ( productId !== undefined ) {
        variantProductIds.add( productId );
        if ( row.textValue !== null ) {
          const set = productIdsByTextValue.get( row.textValue ) ?? new Set<number>();
          set.add( productId );
          productIdsByTextValue.set( row.textValue, set );
        }
      }
    }

    const unionProductIds = new Set<number>( [ ...productAttrIds, ...variantProductIds ] );

    let removedValues: string[] = [];
    let productsLosingValuesCount = 0;
    const blockedVariantValues: BlockedVariantValueDto[] = [];

    if ( existing.type === 'options' ) {
      const nextValueSet = new Set( deduplicateAttributeValues( input.values ) );
      removedValues = existing.values.filter( ( value ) => !nextValueSet.has( value ) );

      if ( removedValues.length > 0 ) {
        const removedSet = new Set( removedValues );
        for ( const pa of productAssignments ) {
          if ( pa.textValues.some( ( val ) => removedSet.has( val ) ) ) {
            productsLosingValuesCount += 1;
          }
        }

        const previewCandidateIds = new Set<number>();
        for ( const value of removedValues ) {
          const affectedIds = productIdsByTextValue.get( value );
          if ( affectedIds && affectedIds.size > 0 ) {
            for ( const productId of affectedIds ) {
              previewCandidateIds.add( productId );
            }
          }
        }

        const previewMap = await this.loadProductPreviews( this.prisma.db.orm, previewCandidateIds );
        for ( const value of removedValues ) {
          const affectedIds = productIdsByTextValue.get( value );
          if ( affectedIds && affectedIds.size > 0 ) {
            blockedVariantValues.push( {
              value,
              variantProductCount: affectedIds.size,
              productsPreview: this.pickPreviews( affectedIds, previewMap )
            } );
          }
        }
      }
    }

    return {
      affectedProductsCount: unionProductIds.size,
      productAttributeCount: productAttrIds.size,
      variantProductCount: variantProductIds.size,
      removedValues,
      productsLosingValuesCount,
      blockedVariantValues
    };
  }

  async updateAttribute( id: number, input: UpdateAttributeRequest ): Promise<AttributeDto> {
    try {
      return await this.prisma.db.transaction( async ( tx ) => {
        const existing = await tx.orm.public.Attribute
          .where( { id } )
          .forUpdate()
          .first();
        if ( !existing ) {
          throw new NotFoundException( 'Attribute not found' );
        }

        const validated = validateAndNormalizeAttributeTypeFields(
          existing.type,
          input.values,
          input.unit,
          input.isFilterable
        );
        if ( !validated.ok ) {
          throw new BadRequestException( validated.message );
        }

        if ( existing.type === 'options' ) {
          const nextValueSet = new Set( validated.data.values );
          const removedValues = existing.values.filter( ( value ) => !nextValueSet.has( value ) );

          if ( removedValues.length > 0 ) {
            const removedSet = new Set( removedValues );
            const variantRows = await tx.orm.public.ProductVariantAttributeValue
              .where( { attributeId: id } )
              .select( 'textValue' )
              .all();

            const blockedValues = removedValues.filter( ( value ) => (
              variantRows.some( ( row ) => row.textValue === value )
            ) );
            if ( blockedValues.length > 0 ) {
              throw new ConflictException(
                `Cannot remove values used by product variations: ${ blockedValues.join( ', ' ) }`
              );
            }

            const productRows = await tx.orm.public.ProductAttributeValue
              .where( { attributeId: id } )
              .select( 'productId', 'textValues' )
              .forUpdate()
              .all();

            for ( const row of productRows ) {
              if ( !row.textValues.some( ( val ) => removedSet.has( val ) ) ) {
                continue;
              }

              const surviving = row.textValues.filter( ( val ) => !removedSet.has( val ) );
              if ( surviving.length === 0 ) {
                await tx.orm.public.ProductAttributeValue
                  .where( { productId: row.productId, attributeId: id } )
                  .delete();
              } else {
                await tx.orm.public.ProductAttributeValue
                  .where( { productId: row.productId, attributeId: id } )
                  .update( { textValues: surviving } );
              }
            }
          }
        }

        await tx.orm.public.Attribute
          .where( { id } )
          .update( {
            name: input.name,
            slug: input.slug,
            values: validated.data.values,
            unit: validated.data.unit,
            isFilterable: validated.data.isFilterable
          } );

        return this.getAttributeDtoOrThrow( tx.orm, id );
      } );
    } catch ( error ) {
      if ( isUniqueViolation( error ) ) {
        throw new ConflictException( 'An attribute with this slug already exists' );
      }
      throw error;
    }
  }

  async analyzeDeletionImpact( input: DeleteAttributesRequest ): Promise<AttributeDeletionImpactDto> {
    const uniqueIds = Array.from( new Set( input.ids ) );
    if ( uniqueIds.length === 0 ) {
      return { deletableIds: [], blockedAttributes: [], affectedProductAttributesCount: 0 };
    }

    const [ attributes, productAssignments, variantAssignments ] = await Promise.all( [
      this.prisma.db.orm.public.Attribute
        .where( ( a ) => a.id.in( uniqueIds ) )
        .select( 'id', 'name' )
        .all(),
      this.prisma.db.orm.public.ProductAttributeValue
        .where( ( pa ) => pa.attributeId.in( uniqueIds ) )
        .select( 'attributeId', 'productId' )
        .all(),
      this.prisma.db.orm.public.ProductVariantAttributeValue
        .where( ( pv ) => pv.attributeId.in( uniqueIds ) )
        .select( 'attributeId' )
        .include( 'variant', ( v ) => v.select( 'productId' ) )
        .all()
    ] );

    const variantProductsByAttrId = new Map<number, Set<number>>();
    const previewCandidateIds = new Set<number>();

    for ( const row of variantAssignments ) {
      const productId = row.variant?.productId;
      if ( productId === undefined ) {
        continue;
      }

      const set = variantProductsByAttrId.get( row.attributeId ) ?? new Set<number>();
      set.add( productId );
      variantProductsByAttrId.set( row.attributeId, set );
      previewCandidateIds.add( productId );
    }

    const previewMap = await this.loadProductPreviews( this.prisma.db.orm, previewCandidateIds );

    const deletableIds: number[] = [];
    const deletableIdSet = new Set<number>();
    const blockedAttributes: BlockedVariantAttributeDto[] = [];

    for ( const attr of attributes ) {
      const variantProductIds = variantProductsByAttrId.get( attr.id );
      if ( variantProductIds && variantProductIds.size > 0 ) {
        blockedAttributes.push( {
          id: attr.id,
          name: attr.name,
          variantProductCount: variantProductIds.size,
          productsPreview: this.pickPreviews( variantProductIds, previewMap )
        } );
      } else {
        deletableIds.push( attr.id );
        deletableIdSet.add( attr.id );
      }
    }

    const affectedProductIds = new Set<number>();
    for ( const row of productAssignments ) {
      if ( deletableIdSet.has( row.attributeId ) ) {
        affectedProductIds.add( row.productId );
      }
    }

    return {
      deletableIds,
      blockedAttributes,
      affectedProductAttributesCount: affectedProductIds.size
    };
  }

  async deleteAttributes( input: DeleteAttributesRequest ): Promise<DeleteAttributesResultDto> {
    const uniqueIds = Array.from( new Set( input.ids ) );

    return this.prisma.db.transaction( async ( tx ) => {
      const existingAttributes = await tx.orm.public.Attribute
        .where( ( a ) => a.id.in( uniqueIds ) )
        .select( 'id', 'name' )
        .forUpdate()
        .all();

      const existingIds = existingAttributes.map( ( attr ) => attr.id );
      if ( existingIds.length === 0 ) {
        return { deletedCount: 0 };
      }

      const variantUsage = await tx.orm.public.ProductVariantAttributeValue
        .where( ( pv ) => pv.attributeId.in( existingIds ) )
        .select( 'attributeId' )
        .all();

      if ( variantUsage.length > 0 ) {
        const blockedIdSet = new Set( variantUsage.map( ( row ) => row.attributeId ) );
        const blockedNames = existingAttributes
          .filter( ( attr ) => blockedIdSet.has( attr.id ) )
          .map( ( attr ) => attr.name );

        throw new ConflictException(
          `Cannot delete attributes used by product variations: ${ blockedNames.join( ', ' ) }`
        );
      }

      // ProductAttributeValue rows cascade automatically on Attribute delete without removing products.
      await tx.orm.public.Attribute
        .where( ( a ) => a.id.in( existingIds ) )
        .deleteAll();

      return { deletedCount: existingIds.length };
    } );
  }

  private async getAttributeDtoOrThrow( orm: PrismaOrm, id: number ): Promise<AttributeDto> {
    const [ attr, productAssignments, variantAssignments ] = await Promise.all( [
      orm.public.Attribute.first( { id } ),
      orm.public.ProductAttributeValue
        .where( { attributeId: id } )
        .select( 'productId' )
        .all(),
      orm.public.ProductVariantAttributeValue
        .where( { attributeId: id } )
        .select( 'textValue' )
        .include( 'variant', ( v ) => v.select( 'productId' ) )
        .all()
    ] );

    if ( !attr ) {
      throw new NotFoundException( 'Attribute not found' );
    }

    const stats: AttributeUsageStats = {
      productAttributeIds: new Set( productAssignments.map( ( row ) => row.productId ) ),
      variantProductIds: new Set<number>(),
      lockedVariantValues: new Set<string>()
    };

    for ( const row of variantAssignments ) {
      recordVariantUsage( stats, row );
    }

    return toAttributeDto( attr, stats );
  }

  private async loadProductPreviews(
    orm: PrismaOrm,
    productIds: Set<number>
  ): Promise<Map<number, AttributeProductPreview>> {
    if ( productIds.size === 0 ) {
      return new Map();
    }

    const rows = await orm.public.Product
      .where( ( p ) => p.id.in( Array.from( productIds ) ) )
      .select( 'id', 'name' )
      .orderBy( ( p ) => p.name.asc() )
      .all();

    return new Map( rows.map( ( row ) => [ row.id, { id: row.id, name: row.name } ] ) );
  }

  private pickPreviews(
    productIds: Set<number>,
    previewMap: Map<number, AttributeProductPreview>
  ): AttributeProductPreview[] {
    const previews: AttributeProductPreview[] = [];
    for ( const [ id, preview ] of previewMap ) {
      if ( productIds.has( id ) ) {
        previews.push( preview );
        if ( previews.length >= PRODUCT_PREVIEW_LIMIT ) {
          break;
        }
      }
    }
    return previews;
  }
}
