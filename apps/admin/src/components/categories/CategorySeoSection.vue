<template>
  <div class="rounded-xl border border-gold-light/35 bg-surface/35 overflow-hidden">
    <button type="button" class="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" :aria-expanded="isOpen" @click="isOpen = !isOpen">
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="size-7 rounded-lg bg-primary/10 border border-gold-light/40 text-gold-dark flex items-center justify-center shrink-0" aria-hidden="true">
          <Globe class="size-3.5" />
        </span>

        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <span class="text-xs font-semibold uppercase tracking-[0.12em] text-foreground">
            SEO nos Buscadores
          </span>

          <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold" :class="hasCustomSeo ? 'border-primary/45 bg-primary/10 text-gold-dark' : 'border-gold-light/50 bg-background text-muted-foreground'">
            {{ hasCustomSeo ? 'Personalizado' : 'Automático' }}
          </Badge>
        </div>
      </div>

      <ChevronDown class="size-4 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none shrink-0" aria-hidden="true" :class="isOpen ? 'rotate-180 text-gold-dark' : ''" />
    </button>

    <div class="border-t border-gold-light/25 p-4 space-y-4 bg-background/60" v-if="isOpen">
      <!-- Compact Google Mobile SERP Preview -->
      <div class="space-y-2">
        <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Pré-visualização no Google (Celular)
        </p>

        <div class="rounded-xl border border-black/10 bg-white p-3.5 shadow-warm-sm space-y-2 font-sans">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="size-6 rounded-full bg-white border border-black/10 p-0.5 overflow-hidden flex items-center justify-center shrink-0" aria-hidden="true">
                <img src="/storefront-favicon.png" alt="Sagrada Família" class="size-full object-contain" />
              </span>

              <div class="min-w-0 leading-tight">
                <p class="text-[11px] font-medium text-[#202124] truncate">
                  Sagrada Família
                </p>
                <p class="text-[10px] text-[#4d5156] truncate">
                  {{ serpBreadcrumb }}
                </p>
              </div>
            </div>

            <MoreVertical class="size-3.5 text-[#70757a] shrink-0" aria-hidden="true" />
          </div>

          <p class="text-[15px] leading-snug font-normal text-[#1a0dab] line-clamp-2">
            {{ effectiveTitle || 'Nome da Categoria | Sagrada Família' }}
          </p>

          <div class="flex items-start justify-between gap-3">
            <p class="flex-1 text-xs leading-relaxed text-[#4d5156] line-clamp-3">
              {{ effectiveDescription }}
            </p>

            <img class="size-16 rounded-lg object-cover border border-black/10 bg-white shrink-0" v-if="previewImageUrl" :src="previewImageUrl" :alt="fallbackName || 'Imagem da categoria'" />
          </div>
        </div>
      </div>

      <!-- SEO Title -->
      <div class="space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <Label for="category-seo-title" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Título SEO (seoTitle)
          </Label>

          <span class="text-[11px] tabular-nums" :class="titleCounterClass">
            {{ seoTitle.trim().length > 0 ? `${ seoTitle.trim().length }/${ CATEGORY_SEO_TITLE_RECOMMENDED_LENGTH }` : `Automático (${ effectiveTitle.length }/${ CATEGORY_SEO_TITLE_RECOMMENDED_LENGTH })` }}
          </span>
        </div>

        <Input id="category-seo-title" type="text" class="h-10 rounded-xl border-gold-light/50 bg-background" :placeholder="defaultSeoTitle || 'Nome da Categoria | Sagrada Família'" :model-value="seoTitle" @update:model-value="emit( 'update:seoTitle', String( $event ) )" />

        <div class="h-1.5 w-full rounded-full bg-surface overflow-hidden" aria-hidden="true">
          <div class="h-full rounded-full transition-all duration-200 motion-reduce:transition-none" :class="titleMeterClass" :style="{ width: titleProgressWidth }" />
        </div>
      </div>

      <!-- SEO Description -->
      <div class="space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <Label for="category-seo-description" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Descrição SEO (seoDescription)
          </Label>

          <span class="text-[11px] tabular-nums" :class="descriptionCounterClass">
            {{ seoDescription.trim().length > 0 ? `${ seoDescription.trim().length }/${ CATEGORY_SEO_DESCRIPTION_RECOMMENDED_LENGTH }` : `Automático (${ effectiveDescription.length }/${ CATEGORY_SEO_DESCRIPTION_RECOMMENDED_LENGTH })` }}
          </span>
        </div>

        <Textarea id="category-seo-description" rows="3" :placeholder="defaultSeoDescription" :model-value="seoDescription" @update:model-value="emit( 'update:seoDescription', $event )" />

        <div class="h-1.5 w-full rounded-full bg-surface overflow-hidden" aria-hidden="true">
          <div class="h-full rounded-full transition-all duration-200 motion-reduce:transition-none" :class="descriptionMeterClass" :style="{ width: descriptionProgressWidth }" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { ChevronDown, Globe, MoreVertical } from '@lucide/vue';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Input } from '@sagrada-familia/ui/input';
  import { Label } from '@sagrada-familia/ui/label';
  import { Textarea } from '@/components/ui/textarea';
  import { usePersistedState } from '@/composables/usePersistedState';
  import { CATEGORY_SEO_DESCRIPTION_RECOMMENDED_LENGTH, CATEGORY_SEO_TITLE_RECOMMENDED_LENGTH } from '@/data/categories';

  const props = defineProps<{
    seoTitle: string;
    seoDescription: string;
    fallbackName: string;
    fallbackDescription: string;
    slug: string;
    parentName?: string;
    parentSlug?: string;
    previewImageUrl?: string;
    isTopLevel: boolean;
  }>();

  const emit = defineEmits<{
    'update:seoTitle': [ value: string ];
    'update:seoDescription': [ value: string ];
  }>();

  const isOpen = usePersistedState<boolean>( 'sf_admin_category_seo_open', false );

  const hasCustomSeo = computed<boolean>( () => {
    return props.seoTitle.trim().length > 0 || props.seoDescription.trim().length > 0;
  } );

  const serpBreadcrumb = computed<string>( () => {
    if ( props.isTopLevel ) {
      return `sagradafamilia.com.br › c › ${ props.slug || 'nova-categoria' }`;
    }

    const pSlug = props.parentSlug || 'categoria';
    return `sagradafamilia.com.br › c › ${ pSlug } › ${ props.slug || 'nova-subcategoria' }`;
  } );

  const defaultSeoTitle = computed<string>( () => {
    const cleanName = props.fallbackName.trim();
    if ( !cleanName ) {
      return '';
    }

    if ( !props.isTopLevel && props.parentName?.trim() ) {
      return `${ cleanName } em ${ props.parentName.trim() } | Sagrada Família`;
    }

    return `${ cleanName } | Sagrada Família`;
  } );

  const defaultSeoDescription = computed<string>( () => {
    if ( props.isTopLevel && props.fallbackDescription.trim() ) {
      return props.fallbackDescription.trim();
    }

    const cleanName = props.fallbackName.trim();
    if ( !props.isTopLevel && cleanName && props.parentName?.trim() ) {
      return `Explore ${ cleanName } na categoria ${ props.parentName.trim() } com curadoria da Sagrada Família.`;
    }

    return 'Explore peças selecionadas com curadoria devocional da Sagrada Família para o seu lar e oração.';
  } );

  const effectiveTitle = computed<string>( () => {
    return props.seoTitle.trim() || defaultSeoTitle.value;
  } );

  const effectiveDescription = computed<string>( () => {
    return props.seoDescription.trim() || defaultSeoDescription.value;
  } );

  const titleProgressWidth = computed<string>( () => {
    return `${ Math.min( 100, Math.round( ( effectiveTitle.value.length / CATEGORY_SEO_TITLE_RECOMMENDED_LENGTH ) * 100 ) ) }%`;
  } );

  const titleMeterClass = computed<string>( () => {
    const len = effectiveTitle.value.length;
    if ( len === 0 ) {
      return 'bg-gold-light/30';
    }
    if ( len < 25 ) {
      return 'bg-amber-500';
    }
    if ( len <= CATEGORY_SEO_TITLE_RECOMMENDED_LENGTH ) {
      return 'bg-emerald-600';
    }
    return 'bg-destructive';
  } );

  const titleCounterClass = computed<string>( () => {
    const len = effectiveTitle.value.length;
    if ( len === 0 ) {
      return 'text-muted-foreground';
    }
    if ( len < 25 ) {
      return 'text-amber-700 font-medium';
    }
    if ( len <= CATEGORY_SEO_TITLE_RECOMMENDED_LENGTH ) {
      return 'text-emerald-700 font-medium';
    }
    return 'text-destructive font-semibold';
  } );

  const descriptionProgressWidth = computed<string>( () => {
    return `${ Math.min( 100, Math.round( ( effectiveDescription.value.length / CATEGORY_SEO_DESCRIPTION_RECOMMENDED_LENGTH ) * 100 ) ) }%`;
  } );

  const descriptionMeterClass = computed<string>( () => {
    const len = effectiveDescription.value.length;
    if ( len === 0 ) {
      return 'bg-gold-light/30';
    }
    if ( len < 60 ) {
      return 'bg-amber-500';
    }
    if ( len <= CATEGORY_SEO_DESCRIPTION_RECOMMENDED_LENGTH ) {
      return 'bg-emerald-600';
    }
    return 'bg-destructive';
  } );

  const descriptionCounterClass = computed<string>( () => {
    const len = effectiveDescription.value.length;
    if ( len === 0 ) {
      return 'text-muted-foreground';
    }
    if ( len < 60 ) {
      return 'text-amber-700 font-medium';
    }
    if ( len <= CATEGORY_SEO_DESCRIPTION_RECOMMENDED_LENGTH ) {
      return 'text-emerald-700 font-medium';
    }
    return 'text-destructive font-semibold';
  } );
</script>
