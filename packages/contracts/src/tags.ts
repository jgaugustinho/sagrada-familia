// Validation constants shared by the API (Zod schemas) and the admin forms.
export const TAG_NAME_MAX_LENGTH = 60;
export const TAG_SLUG_MAX_LENGTH = 80;
export const TAG_ALIAS_MAX_LENGTH = 60;
export const TAG_ALIASES_MAX_COUNT = 10;
export const TAG_SEO_TITLE_RECOMMENDED_LENGTH = 60;
export const TAG_SEO_TITLE_MAX_LENGTH = 160;
export const TAG_SEO_DESCRIPTION_RECOMMENDED_LENGTH = 160;
export const TAG_SEO_DESCRIPTION_MAX_LENGTH = 320;
export const TAG_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const TAG_GROUPS = [ 'devotion', 'sacrament', 'seasonal' ] as const;
export type TagGroup = ( typeof TAG_GROUPS )[ number ];

// Responses
export interface TagDto {
  id: number;
  name: string;
  slug: string;
  group: TagGroup;
  aliases: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  productCount: number;
}

export interface DeleteTagsResultDto {
  deletedCount: number;
}

// Requests
export interface CreateTagRequest {
  name: string;
  slug: string;
  group: TagGroup;
  aliases: string[];
  seoTitle: string | null;
  seoDescription: string | null;
}

export type UpdateTagRequest = CreateTagRequest;

export interface DeleteTagsRequest {
  ids: number[];
}
