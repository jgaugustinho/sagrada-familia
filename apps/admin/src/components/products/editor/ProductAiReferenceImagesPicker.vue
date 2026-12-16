<template>
  <div class="space-y-3">
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <span class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Imagens de referência
        </span>

        <Badge variant="outline" class="rounded-full border-gold-light/55 bg-surface/65 px-2 py-0 text-[10px] font-semibold text-foreground tabular-nums">
          {{ selectedCount }}/{{ maxImages }}
        </Badge>
      </div>

      <button type="button" class="text-xs font-semibold text-gold-dark hover:text-primary transition-colors cursor-pointer" v-if="selectedCount > 0" @click="emit( 'clear-all' )">
        Limpar
      </button>
    </div>

    <!-- Empty Gallery State -->
    <div class="rounded-2xl border-2 border-dashed border-gold-light/50 bg-background/70 p-5 text-center space-y-2.5" v-if="galleryImages.length === 0">
      <span class="mx-auto size-11 rounded-2xl bg-primary/10 border border-gold-light/45 text-gold-dark flex items-center justify-center shadow-warm-sm" aria-hidden="true">
        <Images class="size-5" />
      </span>

      <p class="text-xs font-semibold text-foreground">
        Nenhuma foto na galeria
      </p>

      <p class="text-[11px] text-muted-foreground leading-relaxed">
        Opcional — adicione fotos na seção Galeria de Imagens caso queira usá-las como referência para a IA.
      </p>
    </div>

    <!-- Parent Gallery Selector Grid -->
    <template v-else>
      <div class="grid grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-0.5">
        <button type="button" class="relative aspect-square rounded-xl border-2 bg-white overflow-hidden transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" v-for="galleryImg in galleryImages" :key="galleryImg.id" :aria-pressed="isGalleryImageSelected( galleryImg.id )" :aria-label="`${ isGalleryImageSelected( galleryImg.id ) ? 'Remover da seleção' : 'Usar na IA' }: ${ galleryImg.label }`" :title="getGalleryButtonTitle( galleryImg )" :disabled="isLimitReached && !isGalleryImageSelected( galleryImg.id )" :class="getGalleryButtonClass( galleryImg.id )" @click="emit( 'toggle-gallery', galleryImg.id )">
          <img class="size-full object-cover select-none" draggable="false" :src="galleryImg.url" :alt="galleryImg.label" />

          <span class="absolute top-1.5 right-1.5 size-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-warm-sm" aria-hidden="true" v-if="isGalleryImageSelected( galleryImg.id )">
            <Check class="size-3 stroke-[3]" />
          </span>

          <span class="absolute bottom-1.5 left-1.5 inline-flex items-center gap-0.5 rounded-full bg-dark-deep/75 px-1.5 py-0.5 text-[9px] font-semibold text-background" aria-hidden="true" v-if="galleryImg.isCover">
            <Star class="size-2 fill-gold-bright text-gold-bright" />
            <span>Capa</span>
          </span>
        </button>
      </div>

      <p class="text-[11px] text-muted-foreground leading-relaxed">
        Opcional — selecione até {{ maxImages }} fotos da galeria do produto para enviar como referência à IA.
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { Check, Images, Star } from '@lucide/vue';
  import { Badge } from '@sagrada-familia/ui/badge';
  import type { AiGalleryImageOption } from '@/composables/useProductAiGenerator';

  const props = defineProps<{
    galleryImages: AiGalleryImageOption[];
    selectedCount: number;
    maxImages: number;
    isGalleryImageSelected: ( galleryImageId: string ) => boolean;
  }>();

  const emit = defineEmits<{
    'toggle-gallery': [ galleryImageId: string ];
    'clear-all': [];
  }>();

  const isLimitReached = computed<boolean>( () => props.selectedCount >= props.maxImages );

  const getGalleryButtonClass = ( galleryImageId: string ): string => {
    if ( props.isGalleryImageSelected( galleryImageId ) ) {
      return 'border-primary ring-1 ring-primary/30 cursor-pointer';
    }

    if ( isLimitReached.value ) {
      return 'border-gold-light/30 opacity-45 cursor-not-allowed';
    }

    return 'border-gold-light/40 hover:border-primary/65 cursor-pointer';
  };

  const getGalleryButtonTitle = ( galleryImg: AiGalleryImageOption ): string => {
    if ( isLimitReached.value && !props.isGalleryImageSelected( galleryImg.id ) ) {
      return `Limite de ${ props.maxImages } imagens atingido`;
    }

    return galleryImg.isCover ? `${ galleryImg.label } (Capa)` : galleryImg.label;
  };
</script>
