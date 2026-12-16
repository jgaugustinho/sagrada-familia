export const AI_MODEL_KEYS = [ 'luna', 'terra', 'sol', 'astra' ] as const;
export type AiModelKey = ( typeof AI_MODEL_KEYS )[ number ];

export const RECOMMENDED_AI_MODEL: AiModelKey = 'terra';
export const AI_API_KEY_MAX_LENGTH = 256;

export interface AiModelOption {
  key: AiModelKey;
  label: string;
  description: string;
  recommended: boolean;
}

export const AI_MODEL_OPTIONS: readonly AiModelOption[] = [
  {
    key: 'luna',
    label: 'Luna',
    description: 'Geração mais rápida e econômica para textos objetivos.',
    recommended: false
  },
  {
    key: 'terra',
    label: 'Terra',
    description: 'Melhor equilíbrio entre qualidade editorial, visão e custo-benefício para o catálogo.',
    recommended: true
  },
  {
    key: 'sol',
    label: 'Sol',
    description: 'Alta capacidade analítica para descrições mais detalhadas.',
    recommended: false
  },
  {
    key: 'astra',
    label: 'Astra',
    description: 'Máxima profundidade e raciocínio para peças complexas.',
    recommended: false
  }
];

export function isAiModelKey( value: unknown ): value is AiModelKey {
  return typeof value === 'string' && ( AI_MODEL_KEYS as readonly string[] ).includes( value );
}

export interface AiSettingsDto {
  apiKey: string | null;
  model: AiModelKey | null;
}

export interface UpdateAiSettingsRequest {
  apiKey: string;
  model: AiModelKey | null;
}

export interface VerifyAiApiKeyRequest {
  apiKey: string;
}
