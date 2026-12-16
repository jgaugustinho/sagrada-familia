import { Body, Controller, Delete, Get, HttpCode, Post, Put } from '@nestjs/common';
import type { AiSettingsDto } from '@sagrada-familia/contracts';
import { updateAiSettingsSchema, verifyAiApiKeySchema, type UpdateAiSettingsInput, type VerifyAiApiKeyInput } from './settings.schemas.js';
import { SettingsService } from './settings.service.js';

@Controller( 'settings' )
export class SettingsController {
  constructor( private readonly settings: SettingsService ) { }

  @Get( 'ai' )
  getAiSettings(): Promise<AiSettingsDto> {
    return this.settings.getAiSettings();
  }

  @Put( 'ai' )
  updateAiSettings(
    @Body( { schema: updateAiSettingsSchema } ) body: UpdateAiSettingsInput
  ): Promise<AiSettingsDto> {
    return this.settings.updateAiSettings( body );
  }

  @Delete( 'ai' )
  clearAiSettings(): Promise<AiSettingsDto> {
    return this.settings.clearAiSettings();
  }

  @Post( 'ai/verify' )
  @HttpCode( 204 )
  verifyAiApiKey(
    @Body( { schema: verifyAiApiKeySchema } ) body: VerifyAiApiKeyInput
  ): Promise<void> {
    return this.settings.verifyAiApiKey( body.apiKey );
  }
}
