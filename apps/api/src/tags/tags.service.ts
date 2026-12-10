import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { CreateTagRequest, DeleteTagsRequest, DeleteTagsResultDto, TagDto, TagGroup, UpdateTagRequest } from '@sagrada-familia/contracts';
import { isUniqueViolation } from '../prisma/pg-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';

interface TagRow {
  id: number;
  name: string;
  slug: string;
  group: TagGroup;
  aliases: readonly string[];
  seoTitle: string | null;
  seoDescription: string | null;
}

function toTagDto( tag: TagRow, productCount: number ): TagDto {
  return {
    id: tag.id,
    name: tag.name,
    slug: tag.slug,
    group: tag.group,
    aliases: [ ...tag.aliases ],
    seoTitle: tag.seoTitle,
    seoDescription: tag.seoDescription,
    productCount
  };
}

@Injectable()
export class TagsService {
  constructor( private readonly prisma: PrismaService ) { }

  async findAll(): Promise<TagDto[]> {
    const rows = await this.prisma.db.orm.public.Tag
      .orderBy( ( t ) => t.name.asc() )
      .include( 'products', ( p ) => p.count() )
      .all();

    return rows.map( ( tag ) => toTagDto( tag, tag.products ) );
  }

  async createTag( input: CreateTagRequest ): Promise<TagDto> {
    try {
      const created = await this.prisma.db.orm.public.Tag.create( {
        name: input.name,
        slug: input.slug,
        group: input.group,
        aliases: input.aliases,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription
      } );

      return toTagDto( created, 0 );
    } catch ( error ) {
      if ( isUniqueViolation( error ) ) {
        throw new ConflictException( 'A tag with this slug already exists' );
      }
      throw error;
    }
  }

  async updateTag( id: number, input: UpdateTagRequest ): Promise<TagDto> {
    const existing = await this.prisma.db.orm.public.Tag.first( { id } );
    if ( !existing ) {
      throw new NotFoundException( 'Tag not found' );
    }

    try {
      await this.prisma.db.orm.public.Tag.where( { id } ).update( {
        name: input.name,
        slug: input.slug,
        group: input.group,
        aliases: input.aliases,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription
      } );
    } catch ( error ) {
      if ( isUniqueViolation( error ) ) {
        throw new ConflictException( 'A tag with this slug already exists' );
      }
      throw error;
    }

    const updated = await this.prisma.db.orm.public.Tag
      .where( { id } )
      .include( 'products', ( p ) => p.count() )
      .first();

    if ( !updated ) {
      throw new NotFoundException( 'Tag not found' );
    }

    return toTagDto( updated, updated.products );
  }

  async deleteTags( input: DeleteTagsRequest ): Promise<DeleteTagsResultDto> {
    const uniqueIds = Array.from( new Set( input.ids ) );

    return this.prisma.db.transaction( async ( tx ) => {
      const existingTags = await tx.orm.public.Tag
        .where( ( t ) => t.id.in( uniqueIds ) )
        .select( 'id' )
        .all();

      const existingIds = existingTags.map( ( tag ) => tag.id );
      if ( existingIds.length > 0 ) {
        // ProductTag rows cascade automatically on Tag delete without removing products.
        await tx.orm.public.Tag
          .where( ( t ) => t.id.in( existingIds ) )
          .deleteAll();
      }

      return { deletedCount: existingIds.length };
    } );
  }
}
