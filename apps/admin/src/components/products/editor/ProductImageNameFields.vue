<template>
  <div class="space-y-4">
    <!-- File Name -->
    <div class="space-y-1.5">
      <div class="flex flex-col items-start gap-1.5">
        <Label class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground" :for="`${ idPrefix }-file-slug`">
          Nome do arquivo
        </Label>

        <div class="flex flex-wrap items-center gap-2">
          <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold" :class="modelValue.isFileSlugManual ? 'border-gold-light bg-surface text-foreground' : 'border-emerald-600/30 bg-emerald-500/10 text-emerald-800'">
            {{ modelValue.isFileSlugManual ? 'Editado manualmente' : 'Gerado automaticamente' }}
          </Badge>

          <button type="button" class="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:text-primary transition-colors cursor-pointer" v-if="modelValue.isFileSlugManual" @click="syncFileSlug">
            <RotateCcw class="size-3" aria-hidden="true" />
            <span>Sincronizar</span>
          </button>

          <span class="text-[11px] tabular-nums" :class="modelValue.fileSlug.length >= PRODUCT_IMAGE_FILE_SLUG_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
            {{ modelValue.fileSlug.length }}/{{ PRODUCT_IMAGE_FILE_SLUG_MAX_LENGTH }}
          </span>
        </div>
      </div>

      <Input type="text" class="h-9 rounded-xl border-gold-light/50 bg-background font-mono text-xs" :id="`${ idPrefix }-file-slug`" :maxlength="PRODUCT_IMAGE_FILE_SLUG_MAX_LENGTH" :model-value="modelValue.fileSlug" @update:model-value="updateFileSlug( String( $event ) )" />

      <p class="text-[11px] text-muted-foreground break-all">
        Nome final: <span class="font-mono">{{ normalizedFileSlug }}-[id]-[tamanho]</span>
      </p>
    </div>

    <!-- Alt Text -->
    <div class="space-y-1.5">
      <div class="flex flex-col items-start gap-1.5">
        <Label class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground" :for="`${ idPrefix }-alt`">
          Texto alternativo (alt)
        </Label>

        <div class="flex flex-wrap items-center gap-2">
          <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold" :class="modelValue.isAltManual ? 'border-gold-light bg-surface text-foreground' : 'border-emerald-600/30 bg-emerald-500/10 text-emerald-800'">
            {{ modelValue.isAltManual ? 'Editado manualmente' : 'Gerado automaticamente' }}
          </Badge>

          <button type="button" class="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:text-primary transition-colors cursor-pointer" v-if="modelValue.isAltManual" @click="syncAlt">
            <RotateCcw class="size-3" aria-hidden="true" />
            <span>Sincronizar</span>
          </button>

          <span class="text-[11px] tabular-nums" :class="modelValue.alt.length >= PRODUCT_IMAGE_ALT_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
            {{ modelValue.alt.length }}/{{ PRODUCT_IMAGE_ALT_MAX_LENGTH }}
          </span>
        </div>
      </div>

      <Input type="text" class="h-9 rounded-xl border-gold-light/50 bg-background text-sm" :id="`${ idPrefix }-alt`" :maxlength="PRODUCT_IMAGE_ALT_MAX_LENGTH" :model-value="modelValue.alt" @update:model-value="updateAlt( String( $event ) )" />

      <p class="text-[11px] text-muted-foreground leading-relaxed">
        Descreve a foto para quem usa leitor de tela, aparece quando a imagem não carrega e ajuda o Google a encontrar o produto.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { RotateCcw } from '@lucide/vue';
  import { normalizeImageFileSlug, PRODUCT_IMAGE_ALT_MAX_LENGTH, PRODUCT_IMAGE_FILE_SLUG_MAX_LENGTH } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Input } from '@sagrada-familia/ui/input';
  import { Label } from '@sagrada-familia/ui/label';
  import { buildAutoImageAlt, buildAutoImageFileSlug, type ProductImageNames } from '@/lib/product-editor';

  const props = defineProps<{
    modelValue: ProductImageNames;
    nameSource: string;
    idPrefix: string;
  }>();

  const emit = defineEmits<{
    'update:modelValue': [ value: ProductImageNames ];
  }>();

  const normalizedFileSlug = computed<string>( () => normalizeImageFileSlug( props.modelValue.fileSlug ) );

  const updateFileSlug = ( value: string ) => {
    emit( 'update:modelValue', { ...props.modelValue, fileSlug: value, isFileSlugManual: true } );
  };

  const syncFileSlug = () => {
    emit( 'update:modelValue', { ...props.modelValue, fileSlug: buildAutoImageFileSlug( props.nameSource ), isFileSlugManual: false } );
  };

  const updateAlt = ( value: string ) => {
    emit( 'update:modelValue', { ...props.modelValue, alt: value, isAltManual: true } );
  };

  const syncAlt = () => {
    emit( 'update:modelValue', { ...props.modelValue, alt: buildAutoImageAlt( props.nameSource ), isAltManual: false } );
  };
</script>
