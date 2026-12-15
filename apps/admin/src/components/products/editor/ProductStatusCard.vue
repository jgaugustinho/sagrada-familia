<template>
  <Card class="bg-card/95 border-gold-light/40 shadow-warm-md py-0 gap-0 overflow-hidden">
    <CardHeader class="flex flex-row items-center justify-between gap-3 border-b border-gold-light/25 bg-dark text-background px-5 py-3.5">
      <div class="flex items-center gap-3 min-w-0">
        <span class="size-8 rounded-xl bg-gold-bright/15 border border-gold-bright/35 text-gold-bright flex items-center justify-center shrink-0" aria-hidden="true">
          <BadgeCheck class="size-4" />
        </span>

        <CardTitle class="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-snug text-background truncate">
          Status &amp; Ações
        </CardTitle>
      </div>

      <span class="inline-flex rounded-full bg-card shrink-0">
        <Badge variant="outline" class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" :class="currentStatusMeta.badgeClass">
          <span class="size-1.5 rounded-full" aria-hidden="true" :class="currentStatusMeta.dotClass" />
          {{ currentStatusMeta.label }}
        </Badge>
      </span>
    </CardHeader>

    <CardContent class="p-5 space-y-4">
      <!-- Status Selector (Single Source of Truth) -->
      <div class="space-y-2">
        <p class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Status do produto
        </p>

        <div class="grid grid-cols-3 gap-2">
          <button type="button" class="inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 disabled:cursor-not-allowed" v-for="option in statusOptions" :key="option.value" :disabled="isSaving || isDuplicating" :aria-pressed="status === option.value" :class="status === option.value ? 'border-primary bg-surface text-gold-dark shadow-warm-sm' : 'border-gold-light/45 bg-background text-muted-foreground hover:text-foreground hover:bg-surface/55'" @click="emit( 'update:status', option.value )">
            <span class="size-1.5 rounded-full shrink-0" aria-hidden="true" :class="option.dotClass" />
            <span>{{ option.value === 'active' ? 'Ativo' : option.label }}</span>
          </button>
        </div>

        <p class="text-[11px] text-muted-foreground leading-relaxed">
          {{ statusDescription }}
        </p>
      </div>

      <!-- Unsaved Changes Notice -->
      <div class="flex items-center gap-2 rounded-xl border border-amber-600/30 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-900" v-if="isDirty">
        <span class="size-2 rounded-full bg-amber-600 shrink-0" aria-hidden="true" />
        <span>Alterações não salvas</span>
      </div>

      <!-- Creation & Last Update Dates (When Present) -->
      <dl class="rounded-xl border border-gold-light/25 bg-surface/35 px-3.5 py-3 space-y-1.5 text-xs" v-if="createdAt || updatedAt">
        <div class="flex items-center justify-between gap-2" v-if="createdAt">
          <dt class="text-muted-foreground">Criado em</dt>
          <dd class="font-medium text-foreground tabular-nums">{{ formatDateTime( createdAt ) }}</dd>
        </div>

        <div class="flex items-center justify-between gap-2" v-if="updatedAt">
          <dt class="text-muted-foreground">Última alteração</dt>
          <dd class="font-medium text-foreground tabular-nums">{{ formatDateTime( updatedAt ) }}</dd>
        </div>
      </dl>

      <!-- On-Demand Validation Summary (Shown only after a failed save/publish attempt) -->
      <div role="alert" class="rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-3 space-y-1.5" v-if="errorList.length > 0">
        <div class="flex items-center gap-1.5 text-xs font-semibold text-destructive">
          <CircleAlert class="size-3.5 shrink-0" aria-hidden="true" />
          <span>Pendências para concluir</span>
        </div>

        <ul class="space-y-1 text-[11px] text-destructive/90 list-disc pl-4">
          <li v-for="msg in errorList" :key="msg">{{ msg }}</li>
        </ul>
      </div>

      <!-- Save Outcome Unknown (Timeout / Network Failure) -->
      <div role="alert" class="flex items-start gap-2 rounded-xl border border-amber-600/30 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-900" v-if="isSaveBlocked">
        <CircleAlert class="size-3.5 mt-px shrink-0" aria-hidden="true" />
        <span>O último salvamento não foi confirmado. Recarregue o produto antes de salvar de novo.</span>
      </div>

      <!-- Unified Save & Duplicate Actions -->
      <div class="space-y-2.5 pt-1">
        <Button type="button" class="w-full h-10 rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm btn-sheen cursor-pointer" :disabled="isPrimarySaveDisabled || isSaving || isDuplicating || isSaveBlocked || isReadingPhotos" @click="emit( 'save' )">
          <Loader2 class="size-4 animate-spin" aria-hidden="true" v-if="isSaving || isReadingPhotos" />
          <component class="size-4" aria-hidden="true" v-else :is="primaryButtonIcon" />
          <span>{{ isSaving ? savingLabel : isReadingPhotos ? 'Carregando fotos...' : primaryButtonLabel }}</span>
        </Button>

        <Button type="button" variant="outline" class="w-full h-9 rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark text-xs font-semibold cursor-pointer" v-if="isEditMode" :disabled="isSaving || isDuplicating" @click="emit( 'duplicate' )">
          <Loader2 class="size-3.5 animate-spin text-gold-dark" aria-hidden="true" v-if="isDuplicating" />
          <Copy class="size-3.5 text-gold-dark" aria-hidden="true" v-else />
          <span>{{ isDuplicating ? 'Duplicando...' : 'Duplicar produto' }}</span>
        </Button>
      </div>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
  import type { Component } from 'vue';
  import { computed } from 'vue';
  import { Archive, BadgeCheck, CheckCircle2, CircleAlert, Copy, FileEdit, Loader2, Save } from '@lucide/vue';
  import type { ProductStatus } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Card, CardContent, CardHeader, CardTitle } from '@sagrada-familia/ui/card';
  import { formatDateTime, getProductStatusMeta, PRODUCT_STATUS_META } from '@/lib/products';

  const props = defineProps<{
    status: ProductStatus;
    savedStatus?: ProductStatus;
    isEditMode: boolean;
    isDirty: boolean;
    canSaveDraft: boolean;
    isSaving?: boolean;
    isDuplicating?: boolean;
    isReadingPhotos?: boolean;
    uploadProgress?: { done: number; total: number } | null;
    isSaveBlocked?: boolean;
    validationErrors: Record<string, string>;
    createdAt?: string;
    updatedAt?: string;
  }>();

  const emit = defineEmits<{
    'update:status': [ status: ProductStatus ];
    save: [];
    duplicate: [];
  }>();

  const statusOptions = [
    PRODUCT_STATUS_META.active,
    PRODUCT_STATUS_META.draft,
    PRODUCT_STATUS_META.archived
  ];

  const currentStatusMeta = computed( () => getProductStatusMeta( props.status ) );
  const errorList = computed( () => Object.values( props.validationErrors ) );

  const isPrimarySaveDisabled = computed<boolean>( () => {
    return props.status !== 'active' && !props.canSaveDraft;
  } );

  const savingLabel = computed<string>( () => {
    const progress = props.uploadProgress;
    return progress && progress.total > 0 ? `Enviando imagens ${ progress.done }/${ progress.total }...` : 'Salvando...';
  } );

  const primaryButtonLabel = computed<string>( () => {
    if ( props.status === 'draft' ) {
      return 'Salvar rascunho';
    }

    if ( props.status === 'archived' ) {
      return props.isEditMode && props.savedStatus === 'archived' ? 'Salvar alterações' : 'Arquivar produto';
    }

    return props.isEditMode && props.savedStatus === 'active' ? 'Salvar alterações' : 'Publicar produto';
  } );

  const primaryButtonIcon = computed<Component>( () => {
    if ( props.status === 'draft' ) {
      return FileEdit;
    }

    if ( props.status === 'archived' ) {
      return props.isEditMode && props.savedStatus === 'archived' ? Save : Archive;
    }

    return props.isEditMode && props.savedStatus === 'active' ? Save : CheckCircle2;
  } );

  const statusDescription = computed( () => {
    switch ( props.status ) {
      case 'active':
        return 'Publicado e disponível para compra na vitrine da loja.';
      case 'archived':
        return 'Oculto da loja e preservado apenas no histórico administrativo.';
      case 'draft':
      default:
        return 'Rascunho interno — visível apenas no painel até ser publicado.';
    }
  } );
</script>
