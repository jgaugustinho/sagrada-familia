import { AI_API_KEY_MAX_LENGTH, AI_MODEL_KEYS } from '@sagrada-familia/contracts';
import { z } from 'zod';

export const updateAiSettingsSchema = z.object( {
  apiKey: z.string().trim().min( 1, 'Informe a chave da API OpenAI.' ).max( AI_API_KEY_MAX_LENGTH ),
  model: z.enum( AI_MODEL_KEYS ).nullable()
} );

export type UpdateAiSettingsInput = z.infer<typeof updateAiSettingsSchema>;

export const verifyAiApiKeySchema = z.object( {
  apiKey: z.string().trim().min( 1, 'Informe a chave da API OpenAI.' ).max( AI_API_KEY_MAX_LENGTH )
} );

export type VerifyAiApiKeyInput = z.infer<typeof verifyAiApiKeySchema>;
