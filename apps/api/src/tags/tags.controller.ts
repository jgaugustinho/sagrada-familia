import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import type { CreateTagRequest, DeleteTagsRequest, DeleteTagsResultDto, TagDto, UpdateTagRequest } from '@sagrada-familia/contracts';
import { createTagSchema, deleteTagsSchema, positiveIntIdSchema, updateTagSchema } from './tags.schemas.js';
import { TagsService } from './tags.service.js';

@Controller( 'tags' )
export class TagsController {
  constructor( private readonly tags: TagsService ) { }

  @Get()
  findAll(): Promise<TagDto[]> {
    return this.tags.findAll();
  }

  @Post()
  createTag(
    @Body( { schema: createTagSchema } ) body: CreateTagRequest
  ): Promise<TagDto> {
    return this.tags.createTag( body );
  }

  // Static routes declared before dynamic :id routes (Express 5 route precedence).
  @Post( 'bulk-delete' )
  @HttpCode( 200 )
  deleteTags(
    @Body( { schema: deleteTagsSchema } ) body: DeleteTagsRequest
  ): Promise<DeleteTagsResultDto> {
    return this.tags.deleteTags( body );
  }

  @Patch( ':id' )
  updateTag(
    @Param( 'id', { schema: positiveIntIdSchema } ) id: number,
    @Body( { schema: updateTagSchema } ) body: UpdateTagRequest
  ): Promise<TagDto> {
    return this.tags.updateTag( id, body );
  }
}
