import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import type { AttributeDeletionImpactDto, AttributeDto, AttributeUpdateImpactDto, AttributeUpdateImpactRequest, CreateAttributeRequest, DeleteAttributesRequest, DeleteAttributesResultDto, UpdateAttributeRequest } from '@sagrada-familia/contracts';
import { attributeUpdateImpactSchema, createAttributeSchema, deleteAttributesSchema, positiveIntIdSchema, updateAttributeSchema } from './attributes.schemas.js';
import { AttributesService } from './attributes.service.js';

@Controller( 'attributes' )
export class AttributesController {
  constructor( private readonly attributes: AttributesService ) { }

  @Get()
  findAll(): Promise<AttributeDto[]> {
    return this.attributes.findAll();
  }

  @Post()
  createAttribute(
    @Body( { schema: createAttributeSchema } ) body: CreateAttributeRequest
  ): Promise<AttributeDto> {
    return this.attributes.createAttribute( body );
  }

  // Static routes declared before dynamic :id routes (Express 5 route precedence).
  @Post( 'deletion-impact' )
  @HttpCode( 200 )
  analyzeDeletionImpact(
    @Body( { schema: deleteAttributesSchema } ) body: DeleteAttributesRequest
  ): Promise<AttributeDeletionImpactDto> {
    return this.attributes.analyzeDeletionImpact( body );
  }

  @Post( 'bulk-delete' )
  @HttpCode( 200 )
  deleteAttributes(
    @Body( { schema: deleteAttributesSchema } ) body: DeleteAttributesRequest
  ): Promise<DeleteAttributesResultDto> {
    return this.attributes.deleteAttributes( body );
  }

  @Post( ':id/update-impact' )
  @HttpCode( 200 )
  analyzeUpdateImpact(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number,
    @Body( { schema: attributeUpdateImpactSchema } ) body: AttributeUpdateImpactRequest
  ): Promise<AttributeUpdateImpactDto> {
    return this.attributes.analyzeUpdateImpact( id, body );
  }

  @Patch( ':id' )
  updateAttribute(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number,
    @Body( { schema: updateAttributeSchema } ) body: UpdateAttributeRequest
  ): Promise<AttributeDto> {
    return this.attributes.updateAttribute( id, body );
  }
}
