import { BadGatewayException, BadRequestException, GatewayTimeoutException, HttpException, HttpStatus, Injectable, InternalServerErrorException, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { PRODUCT_AI_MAX_REFERENCE_IMAGES, PRODUCT_SEO_DESCRIPTION_MAX_LENGTH, PRODUCT_SEO_TITLE_MAX_LENGTH, PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH, type CategoryDto, type GenerateProductAiResponseDto } from '@sagrada-familia/contracts';
import OpenAI, { APIConnectionTimeoutError, APIError, APIUserAbortError, AuthenticationError, PermissionDeniedError, RateLimitError } from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import type { ResponseInputContent } from 'openai/resources/responses/responses.js';
import { ZodError } from 'zod';
import { CategoriesService } from '../categories/categories.service.js';
import { ImageProcessingService } from '../media/image-processing.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { buildProductAiUserText, PRODUCT_AI_SYSTEM_PROMPT } from './product-ai.prompt.js';
import { clampPlainText, normalizeSuggestedCategories, sanitizeTipTapHtml } from './product-ai.sanitizer.js';
import { buildAiOutputSchema, type GenerateProductAiBodyInput, type ParsedAiOutput } from './product-ai.schemas.js';

// One attempt, no retries, and below the admin's 65 s request timeout, so the admin always receives the server's answer.
const OPENAI_REQUEST_TIMEOUT_MS = 50_000;

export interface UploadedAiImageFile {
  buffer: Buffer;
}

@Injectable()
export class ProductAiService {
  private readonly logger = new Logger( ProductAiService.name );
  private openAiClient: OpenAI | null = null;
  private cachedApiKey: string | null = null;

  constructor(
    private readonly settings: SettingsService,
    private readonly categories: CategoriesService,
    private readonly prisma: PrismaService,
    private readonly imageProcessing: ImageProcessingService
  ) { }

  async generateSuggestions(
    body: GenerateProductAiBodyInput,
    uploadedFiles: readonly UploadedAiImageFile[],
    signal: AbortSignal
  ): Promise<GenerateProductAiResponseDto> {
    const totalImages = body.persistedImageIds.length + uploadedFiles.length;
    if ( totalImages > PRODUCT_AI_MAX_REFERENCE_IMAGES ) {
      throw new BadRequestException( `Selecione no máximo ${ PRODUCT_AI_MAX_REFERENCE_IMAGES } imagens de referência.` );
    }

    const { apiKey, providerModelId } = await this.settings.getResolvedAiConfig();
    if ( !apiKey ) {
      throw new ServiceUnavailableException( 'A chave da OpenAI não está configurada. Acesse Configurações no painel para informá-la.' );
    }

    if ( !providerModelId ) {
      throw new ServiceUnavailableException( 'Nenhum modelo de IA está selecionado. Acesse Configurações no painel para escolher um modelo.' );
    }

    const client = this.getOpenAiClient( apiKey );

    const [ availableCategories, imageDataUrls ] = await Promise.all( [
      body.fields.categories ? this.categories.findAll() : Promise.resolve<CategoryDto[]>( [] ),
      this.prepareImageDataUrls( body.persistedImageIds, uploadedFiles )
    ] );

    const userText = buildProductAiUserText( {
      productName: body.productName,
      additionalInfo: body.additionalInfo,
      selectedFields: body.fields,
      availableCategories
    } );

    const userContent: ResponseInputContent[] = [
      { type: 'input_text', text: userText },
      ...imageDataUrls.map( ( imageUrl ): ResponseInputContent => ( {
        type: 'input_image',
        image_url: imageUrl,
        detail: 'auto'
      } ) )
    ];

    const parsed = await this.callOpenAi( client, providerModelId, userContent, body.fields, signal );

    return this.buildSanitizedResponse( parsed, availableCategories );
  }

  private getOpenAiClient( apiKey: string ): OpenAI {
    if ( !this.openAiClient || this.cachedApiKey !== apiKey ) {
      this.cachedApiKey = apiKey;
      this.openAiClient = new OpenAI( {
        apiKey,
        timeout: OPENAI_REQUEST_TIMEOUT_MS,
        maxRetries: 0
      } );
    }

    return this.openAiClient;
  }

  private async prepareImageDataUrls(
    persistedImageIds: readonly number[],
    uploadedFiles: readonly UploadedAiImageFile[]
  ): Promise<string[]> {
    const [ persistedDataUrls, uploadedDataUrls ] = await Promise.all( [
      this.loadPersistedImageDataUrls( persistedImageIds ),
      Promise.all( uploadedFiles.map( ( file ) => this.normalizeUploadedImage( file ) ) )
    ] );

    return [ ...persistedDataUrls, ...uploadedDataUrls ];
  }

  private async normalizeUploadedImage( file: UploadedAiImageFile ): Promise<string> {
    try {
      return await this.imageProcessing.normalizeImageForAi( file.buffer );
    } catch {
      throw new BadRequestException( 'Uma das imagens enviadas não pôde ser processada.' );
    }
  }

  private async loadPersistedImageDataUrls( persistedImageIds: readonly number[] ): Promise<string[]> {
    if ( persistedImageIds.length === 0 ) {
      return [];
    }

    const rows = await this.prisma.db.orm.public.ProductImage
      .where( ( image ) => image.id.in( [ ...persistedImageIds ] ) )
      .select( 'id', 'storagePrefix', 'widths' )
      .all();

    const rowById = new Map( rows.map( ( row ) => [ row.id, row ] ) );

    return Promise.all( persistedImageIds.map( async ( id ) => {
      const row = rowById.get( id );
      if ( !row ) {
        throw new NotFoundException( 'Uma das imagens selecionadas não existe mais. Recarregue a página e tente novamente.' );
      }

      const buffer = await this.imageProcessing.readProcessedImageBuffer( row.storagePrefix, row.widths );
      if ( !buffer ) {
        this.logger.error( `Processed asset missing in R2 for ProductImage ${ id } (${ row.storagePrefix }).` );
        throw new InternalServerErrorException( 'Não foi possível carregar uma das imagens salvas do produto.' );
      }

      try {
        return await this.imageProcessing.normalizeImageForAi( buffer );
      } catch ( error ) {
        this.logger.error( `Stored asset for ProductImage ${ id } could not be processed: ${ error instanceof Error ? error.message : String( error ) }` );
        throw new InternalServerErrorException( 'Uma das imagens salvas do produto não pôde ser processada.' );
      }
    } ) );
  }

  private async callOpenAi(
    client: OpenAI,
    model: string,
    userContent: ResponseInputContent[],
    selectedFields: GenerateProductAiBodyInput[ 'fields' ],
    signal: AbortSignal
  ): Promise<ParsedAiOutput> {
    try {
      const response = await client.responses.parse(
        {
          model,
          instructions: PRODUCT_AI_SYSTEM_PROMPT,
          input: [
            {
              role: 'user',
              content: userContent
            }
          ],
          text: {
            format: zodTextFormat( buildAiOutputSchema( selectedFields ), 'product_ai_suggestions' )
          }
        },
        { signal }
      );

      if ( response.error ) {
        this.logger.error( `OpenAI response error (${ response.error.code }): ${ response.error.message }` );
        throw new BadGatewayException( 'Não foi possível concluir a geração de conteúdo com a IA.' );
      }

      if ( response.incomplete_details ) {
        this.logger.warn( `OpenAI response incomplete: ${ response.incomplete_details.reason ?? 'unknown' }` );
      }

      if ( !response.output_parsed ) {
        this.logger.error( 'OpenAI returned no parsed output for product suggestions.' );
        throw new BadGatewayException( 'A IA retornou uma resposta vazia. Tente novamente.' );
      }

      return response.output_parsed;
    } catch ( error ) {
      if ( error instanceof HttpException ) {
        throw error;
      }

      throw this.mapOpenAiError( error );
    }
  }

  private mapOpenAiError( error: unknown ): HttpException {
    if ( error instanceof APIUserAbortError ) {
      this.logger.log( 'OpenAI request aborted because the admin closed the connection.' );
      return new BadRequestException( 'A geração com IA foi cancelada.' );
    }

    if ( error instanceof ZodError || error instanceof SyntaxError ) {
      this.logger.error( `OpenAI output did not match the expected schema: ${ error.message }` );
      return new BadGatewayException( 'A resposta da IA não correspondeu ao formato esperado. Tente novamente.' );
    }

    if ( error instanceof APIConnectionTimeoutError ) {
      this.logger.warn( 'OpenAI request timed out.' );
      return new GatewayTimeoutException( 'A geração com IA demorou mais que o esperado. Tente novamente em instantes.' );
    }

    if ( error instanceof RateLimitError ) {
      this.logger.warn( `OpenAI rate limit: ${ error.message }` );
      if ( error.code === 'insufficient_quota' ) {
        return new HttpException( 'A conta da OpenAI está sem créditos ou atingiu a cota configurada. Verifique o faturamento na plataforma da OpenAI.', HttpStatus.TOO_MANY_REQUESTS );
      }
      return new HttpException( 'O serviço de IA está temporariamente sobrecarregado. Aguarde alguns instantes e tente novamente.', HttpStatus.TOO_MANY_REQUESTS );
    }

    if ( error instanceof AuthenticationError || error instanceof PermissionDeniedError ) {
      this.logger.error( `OpenAI auth/permission failure (${ error.status }): ${ error.message }` );
      return new ServiceUnavailableException( 'As credenciais do serviço de IA não foram aceitas pelo provedor.' );
    }

    if ( error instanceof APIError ) {
      this.logger.error( `OpenAI API error (${ error.status ?? 'unknown' }): ${ error.message }` );
      return new BadGatewayException( 'O serviço de IA falhou ao gerar as sugestões. Tente novamente.' );
    }

    this.logger.error( `Unexpected error calling OpenAI: ${ error instanceof Error ? error.message : String( error ) }` );
    return new BadGatewayException( 'Não foi possível se comunicar com o serviço de IA.' );
  }

  private buildSanitizedResponse(
    parsed: ParsedAiOutput,
    availableCategories: readonly CategoryDto[]
  ): GenerateProductAiResponseDto {
    const response: GenerateProductAiResponseDto = {};

    if ( parsed.shortDescription !== undefined ) {
      response.shortDescription = clampPlainText( parsed.shortDescription, PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH );
    }

    if ( parsed.longDescriptionHtml !== undefined ) {
      response.longDescriptionHtml = sanitizeTipTapHtml( parsed.longDescriptionHtml );
    }

    if ( parsed.seoTitle !== undefined ) {
      response.seoTitle = clampPlainText( parsed.seoTitle, PRODUCT_SEO_TITLE_MAX_LENGTH );
    }

    if ( parsed.seoDescription !== undefined ) {
      response.seoDescription = clampPlainText( parsed.seoDescription, PRODUCT_SEO_DESCRIPTION_MAX_LENGTH );
    }

    if ( parsed.categories !== undefined ) {
      response.categories = normalizeSuggestedCategories( parsed.categories, availableCategories );
    }

    return response;
  }
}
