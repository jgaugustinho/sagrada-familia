import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { isAiModelKey, type AiModelKey, type AiSettingsDto } from '@sagrada-familia/contracts';
import OpenAI, { AuthenticationError, PermissionDeniedError } from 'openai';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateAiSettingsInput } from './settings.schemas.js';

const SETTINGS_SINGLETON_ID = 1;

// Below the admin's default request timeout, so the client receives the error message instead of aborting.
const OPENAI_KEY_CHECK_TIMEOUT_MS = 8_000;

const AI_MODEL_PROVIDER_IDS: Record<AiModelKey, string> = {
  astra: 'gpt-6.3-astra',
  sol: 'gpt-6.2-sol',
  terra: 'gpt-6.1-terra',
  luna: 'gpt-6-luna'
};

interface AppSettingsRow {
  openAiApiKey: string | null;
  openAiModel: string | null;
}

export interface ResolvedAiConfig {
  apiKey: string | null;
  providerModelId: string | null;
}

function parseStoredModel( raw: string | null ): AiModelKey | null {
  return isAiModelKey( raw ) ? raw : null;
}

function toAiSettingsDto( row: AppSettingsRow | null ): AiSettingsDto {
  if ( !row ) {
    return {
      apiKey: null,
      model: null
    };
  }

  return {
    apiKey: row.openAiApiKey?.trim() || null,
    model: parseStoredModel( row.openAiModel )
  };
}

@Injectable()
export class SettingsService {
  private readonly logger = new Logger( SettingsService.name );

  constructor( private readonly prisma: PrismaService ) { }

  // Rejections use 400 rather than 401, which the admin treats as an expired session.
  async verifyAiApiKey( apiKey: string ): Promise<void> {
    const client = new OpenAI( { apiKey, timeout: OPENAI_KEY_CHECK_TIMEOUT_MS, maxRetries: 0 } );

    try {
      await client.models.retrieve( AI_MODEL_PROVIDER_IDS.terra );
    } catch ( error ) {
      if ( error instanceof AuthenticationError || error instanceof PermissionDeniedError ) {
        throw new BadRequestException( 'A OpenAI recusou esta chave. Verifique se ela está ativa, foi copiada corretamente e possui as permissões necessárias.' );
      }

      this.logger.warn( `OpenAI key verification failed: ${ error instanceof Error ? error.message : String( error ) }` );
      throw new ServiceUnavailableException( 'Não foi possível verificar a chave agora. Tente novamente em instantes.' );
    }
  }

  async getAiSettings(): Promise<AiSettingsDto> {
    const row = await this.prisma.db.orm.public.AppSettings.first( { id: SETTINGS_SINGLETON_ID } );
    return toAiSettingsDto( row ?? null );
  }

  async updateAiSettings( input: UpdateAiSettingsInput ): Promise<AiSettingsDto> {
    const existing = await this.prisma.db.orm.public.AppSettings.first( { id: SETTINGS_SINGLETON_ID } );

    if ( existing ) {
      await this.prisma.db.orm.public.AppSettings
        .where( { id: SETTINGS_SINGLETON_ID } )
        .update( {
          openAiApiKey: input.apiKey,
          openAiModel: input.model
        } );

      const updated = await this.prisma.db.orm.public.AppSettings.first( { id: SETTINGS_SINGLETON_ID } );
      return toAiSettingsDto( updated ?? null );
    }

    const created = await this.prisma.db.orm.public.AppSettings.create( {
      id: SETTINGS_SINGLETON_ID,
      openAiApiKey: input.apiKey,
      openAiModel: input.model
    } );

    return toAiSettingsDto( created );
  }

  async clearAiSettings(): Promise<AiSettingsDto> {
    const existing = await this.prisma.db.orm.public.AppSettings.first( { id: SETTINGS_SINGLETON_ID } );
    if ( existing ) {
      await this.prisma.db.orm.public.AppSettings
        .where( { id: SETTINGS_SINGLETON_ID } )
        .update( {
          openAiApiKey: null,
          openAiModel: null
        } );
    }

    return toAiSettingsDto( null );
  }

  async getResolvedAiConfig(): Promise<ResolvedAiConfig> {
    const { apiKey, model } = await this.getAiSettings();

    return {
      apiKey,
      providerModelId: model ? AI_MODEL_PROVIDER_IDS[ model ] : null
    };
  }
}
