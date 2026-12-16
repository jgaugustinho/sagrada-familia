<template>
  <section aria-labelledby="ai-settings-heading" class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
    <!-- Left Column: Title, Status & Description -->
    <div class="lg:col-span-5 xl:col-span-4 space-y-2.5">
      <div class="flex flex-wrap items-center gap-2.5">
        <span class="size-8 rounded-lg bg-primary/10 border border-gold-light/45 text-gold-dark flex items-center justify-center shrink-0" aria-hidden="true">
          <Sparkles class="size-4" />
        </span>

        <h2 id="ai-settings-heading" class="font-serif text-xl sm:text-2xl font-semibold tracking-tight leading-snug text-foreground">
          Inteligência Artificial (OpenAI)
        </h2>

        <Badge variant="outline" class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold shrink-0" :class="isAiConfigured ? 'border-emerald-600/35 bg-emerald-500/10 text-emerald-800' : 'border-gold-light/60 bg-card text-gold-dark'">
          <CheckCircle2 class="size-3" aria-hidden="true" v-if="isAiConfigured" />
          <span>{{ isAiConfigured ? 'Configurada' : 'Pendente' }}</span>
        </Badge>
      </div>

      <p class="text-sm text-muted-foreground leading-relaxed">
        Credencial e modelo usados para gerar descrições, SEO e categorias dos produtos.
      </p>
    </div>

    <!-- Right Column: Controls & Actions -->
    <form novalidate class="lg:col-span-7 xl:col-span-8 max-w-xl space-y-6" @submit.prevent="emit( 'save' )">
      <!-- OpenAI API Key -->
      <div class="space-y-2">
        <Label for="settings-openai-key" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Chave da API OpenAI <span class="text-destructive">*</span>
        </Label>

        <div class="flex flex-col sm:flex-row gap-2">
          <div class="relative flex-1 min-w-0">
            <KeyRound class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/75" aria-hidden="true" />

            <Input id="settings-openai-key" name="openai-api-key" type="text" autocomplete="off" spellcheck="false" placeholder="sk-..." class="h-11 rounded-xl border-gold-light/50 bg-card pl-10 pr-11 font-mono text-sm shadow-warm-sm" :class="isApiKeyVisible ? '' : 'secret-masked'" :maxlength="AI_API_KEY_MAX_LENGTH" :disabled="isSaving || isVerifyingKey || isRemovingKey" :model-value="apiKey" @update:model-value="emit( 'update:apiKey', String( $event ) )" />

            <button type="button" class="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer" :aria-label="isApiKeyVisible ? 'Ocultar chave' : 'Mostrar chave'" :aria-pressed="isApiKeyVisible" @click="toggleApiKeyVisibility">
              <EyeOff class="size-4" aria-hidden="true" v-if="isApiKeyVisible" />
              <Eye class="size-4" aria-hidden="true" v-else />
            </button>
          </div>

          <Button type="button" variant="outline" class="h-11 rounded-xl border-gold-light/55 bg-card text-foreground hover:bg-surface hover:text-gold-dark shadow-warm-sm shrink-0 cursor-pointer" :disabled="!apiKey.trim() || isVerifyingKey || isSaving || isRemovingKey" @click="emit( 'verifyKey' )">
            <Loader2 class="size-4 animate-spin" aria-hidden="true" v-if="isVerifyingKey" />
            <ShieldCheck class="size-4" aria-hidden="true" v-else />
            <span>{{ isVerifyingKey ? 'Verificando...' : 'Verificar chave' }}</span>
          </Button>
        </div>

        <p class="text-[11px] text-muted-foreground leading-relaxed">
          Informe a chave secreta gerada na plataforma da OpenAI para habilitar o assistente de IA no editor de produtos.
        </p>
      </div>

      <!-- AI Model Combobox (Sorted by Power Level) -->
      <div class="space-y-2">
        <Label for="settings-ai-model" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Modelo de IA
        </Label>

        <Select :disabled="!hasApiKeyInput || isSaving || isRemovingKey" :model-value="selectedModel ?? undefined" @update:model-value="handleModelChange">
          <SelectTrigger id="settings-ai-model" class="h-11 rounded-xl border-gold-light/50 bg-card shadow-warm-sm">
            <SelectValue placeholder="Selecione um modelo de IA">
              <span class="inline-flex items-center gap-2 min-w-0" v-if="selectedModelOption">
                <span class="font-semibold text-foreground">{{ selectedModelOption.label }}</span>
                <span class="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-gold-dark" v-if="selectedModelOption.recommended">
                  <Star class="size-2.5 fill-primary text-primary" aria-hidden="true" />
                  <span>Recomendado</span>
                </span>
              </span>
            </SelectValue>
          </SelectTrigger>

          <SelectContent>
            <SelectGroup>
              <SelectItem class="items-start py-2.5" v-for="option in AI_MODEL_OPTIONS" :key="option.key" :value="option.key">
                <div class="flex flex-col gap-0.5 text-left">
                  <div class="flex items-center gap-2">
                    <span class="font-semibold text-foreground">{{ option.label }}</span>

                    <span class="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-2 py-0 text-[10px] font-semibold text-gold-dark" v-if="option.recommended">
                      <Star class="size-2.5 fill-primary text-primary" aria-hidden="true" />
                      <span>Recomendado</span>
                    </span>
                  </div>

                  <span class="text-[11px] font-normal text-muted-foreground leading-snug">
                    {{ option.description }}
                  </span>
                </div>
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>

        <p class="text-[11px] text-muted-foreground leading-relaxed" v-if="!hasApiKeyInput">
          Informe uma chave da API OpenAI para selecionar o modelo.
        </p>

        <p class="text-[11px] text-muted-foreground leading-relaxed" v-else-if="selectedModelOption">
          {{ selectedModelOption.description }}
        </p>
      </div>

      <!-- Actions -->
      <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Button type="button" variant="outline" class="rounded-xl border-destructive/35 bg-card text-destructive hover:bg-destructive/10 hover:text-destructive cursor-pointer" v-if="hasSavedApiKey" :disabled="isSaving || isVerifyingKey || isRemovingKey" @click="emit( 'removeKey' )">
          <Loader2 class="size-4 animate-spin" aria-hidden="true" v-if="isRemovingKey" />
          <Trash2 class="size-4" aria-hidden="true" v-else />
          <span>{{ isRemovingKey ? 'Removendo...' : 'Remover chave' }}</span>
        </Button>

        <div class="flex items-center gap-3 ml-auto">
          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-card text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" v-if="isDirty" :disabled="isSaving || isRemovingKey" @click="emit( 'reset' )">
            Descartar
          </Button>

          <Button type="submit" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm btn-sheen cursor-pointer" :disabled="!canSave || isSaving || isRemovingKey">
            <Loader2 class="size-4 animate-spin" aria-hidden="true" v-if="isSaving" />
            <Save class="size-4" aria-hidden="true" v-else />
            <span>{{ isSaving ? 'Salvando...' : 'Salvar configurações' }}</span>
          </Button>
        </div>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
  import { ref } from 'vue';
  import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Save, ShieldCheck, Sparkles, Star, Trash2 } from '@lucide/vue';
  import { AI_API_KEY_MAX_LENGTH, AI_MODEL_OPTIONS, isAiModelKey, type AiModelKey, type AiModelOption } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Input } from '@sagrada-familia/ui/input';
  import { Label } from '@sagrada-familia/ui/label';
  import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@sagrada-familia/ui/select';

  defineProps<{
    apiKey: string;
    selectedModel: AiModelKey | null;
    selectedModelOption: AiModelOption | null;
    hasSavedApiKey: boolean;
    hasApiKeyInput: boolean;
    isAiConfigured: boolean;
    isDirty: boolean;
    canSave: boolean;
    isSaving: boolean;
    isVerifyingKey: boolean;
    isRemovingKey: boolean;
  }>();

  const emit = defineEmits<{
    'update:apiKey': [ value: string ];
    'update:selectedModel': [ model: AiModelKey ];
    reset: [];
    save: [];
    verifyKey: [];
    removeKey: [];
  }>();

  const isApiKeyVisible = ref( false );

  const toggleApiKeyVisibility = () => {
    isApiKeyVisible.value = !isApiKeyVisible.value;
  };

  const handleModelChange = ( value: unknown ) => {
    if ( isAiModelKey( value ) ) {
      emit( 'update:selectedModel', value );
    }
  };
</script>

<style scoped>
  .secret-masked {
    -webkit-text-security: disc;
  }
</style>
