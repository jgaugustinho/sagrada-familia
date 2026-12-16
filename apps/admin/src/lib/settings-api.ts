import type { AiSettingsDto, UpdateAiSettingsRequest, VerifyAiApiKeyRequest } from '@sagrada-familia/contracts';
import { api } from '@/lib/api';

export async function getAiSettingsApi(): Promise<AiSettingsDto> {
  const { data } = await api.get<AiSettingsDto>( '/settings/ai' );
  return data;
}

export async function updateAiSettingsApi( payload: UpdateAiSettingsRequest ): Promise<AiSettingsDto> {
  const { data } = await api.put<AiSettingsDto>( '/settings/ai', payload );
  return data;
}

export async function clearAiSettingsApi(): Promise<AiSettingsDto> {
  const { data } = await api.delete<AiSettingsDto>( '/settings/ai' );
  return data;
}

export async function verifyAiApiKeyApi( payload: VerifyAiApiKeyRequest ): Promise<void> {
  await api.post( '/settings/ai/verify', payload );
}
