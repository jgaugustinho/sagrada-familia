<template>
  <div class="space-y-8">
    <PageHeader eyebrow="PREFERÊNCIAS DO PAINEL" title="Configurações" subtitle="Configure integrações e parâmetros administrativos da loja." />

    <Separator class="bg-gold-light/30" />

    <!-- Loading State -->
    <div class="py-12 text-center space-y-3" v-if="isLoading">
      <Loader2 class="size-8 animate-spin text-primary mx-auto" aria-hidden="true" />
      <p class="text-sm font-medium text-muted-foreground">
        Carregando configurações do painel...
      </p>
    </div>

    <!-- Error State -->
    <div role="alert" class="max-w-xl rounded-2xl border border-destructive/30 bg-card/70 p-6 sm:p-8 text-center space-y-4" v-else-if="loadError">
      <span class="mx-auto size-12 rounded-2xl bg-destructive/10 border border-destructive/30 text-destructive flex items-center justify-center" aria-hidden="true">
        <AlertCircle class="size-5" />
      </span>

      <h2 class="font-serif text-2xl font-semibold text-foreground">
        Não foi possível carregar as configurações
      </h2>

      <p class="text-sm text-muted-foreground leading-relaxed">
        {{ loadError }}
      </p>

      <div class="pt-1 flex flex-wrap items-center justify-center gap-2">
        <Button type="button" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm cursor-pointer" @click="loadSettings">
          <RotateCcw class="size-4" aria-hidden="true" />
          <span>Tentar novamente</span>
        </Button>
      </div>
    </div>

    <!-- Settings Sections -->
    <div class="divide-y divide-gold-light/25 space-y-10" v-else>
      <AiSettingsSection :api-key="apiKey" :selected-model="selectedModel" :selected-model-option="selectedModelOption" :has-saved-api-key="hasSavedApiKey" :has-api-key-input="hasApiKeyInput" :is-ai-configured="isAiConfigured" :is-dirty="isDirty" :can-save="canSave" :is-saving="isSaving" :is-verifying-key="isVerifyingKey" :is-removing-key="isRemovingKey" @update:api-key="setApiKey" @update:selected-model="setSelectedModel" @reset="resetChanges" @save="saveSettings" @verify-key="verifyApiKey" @remove-key="removeSavedApiKey" />
    </div>
  </div>
</template>

<script setup lang="ts">
  import { onMounted } from 'vue';
  import { AlertCircle, Loader2, RotateCcw } from '@lucide/vue';
  import { Button } from '@sagrada-familia/ui/button';
  import { Separator } from '@sagrada-familia/ui/separator';
  import PageHeader from '@/components/common/PageHeader.vue';
  import AiSettingsSection from '@/components/settings/AiSettingsSection.vue';
  import { useSettingsPage } from '@/composables/useSettingsPage';

  const { isLoading, isSaving, isVerifyingKey, isRemovingKey, loadError, apiKey, selectedModel, hasSavedApiKey, hasApiKeyInput, isAiConfigured, isDirty, canSave, selectedModelOption, loadSettings, setApiKey, setSelectedModel, resetChanges, saveSettings, verifyApiKey, removeSavedApiKey } = useSettingsPage();

  onMounted( () => {
    void loadSettings();
  } );
</script>
