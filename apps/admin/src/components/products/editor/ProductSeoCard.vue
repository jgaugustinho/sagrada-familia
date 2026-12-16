<template>
  <Card id="section-seo" class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
    <div class="flex items-center justify-between gap-3 bg-dark text-background px-6 py-3.5" :class="isOpen ? 'border-b border-gold-light/25' : ''">
      <button type="button" class="flex flex-1 items-center gap-3 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg" :aria-expanded="isOpen" @click="isOpen = !isOpen">
        <span class="size-8 rounded-xl bg-gold-bright/15 border border-gold-bright/35 text-gold-bright flex items-center justify-center shrink-0" aria-hidden="true">
          <Globe class="size-4" />
        </span>

        <div class="flex flex-wrap items-center gap-2.5 min-w-0">
          <p class="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-snug text-background truncate">
            Aparência nos Buscadores (Google)
          </p>

          <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold" :class="hasCustomSeo ? 'border-gold-bright/40 bg-background/10 text-gold-bright' : 'border-background/25 bg-background/10 text-background/80'">
            {{ hasCustomSeo ? 'Personalizado' : 'Padrão automático' }}
          </Badge>
        </div>
      </button>

      <button type="button" aria-label="Alternar seção de SEO" class="inline-flex items-center justify-center size-7 rounded-lg text-background/75 hover:text-gold-bright hover:bg-background/15 transition-colors cursor-pointer shrink-0" :aria-expanded="isOpen" @click="isOpen = !isOpen">
        <ChevronDown class="size-4 transition-transform duration-200 motion-reduce:transition-none" aria-hidden="true" :class="isOpen ? 'rotate-180 text-gold-bright' : ''" />
      </button>
    </div>

    <CardContent class="p-6 space-y-5" v-if="isOpen">
      <p class="text-xs text-muted-foreground leading-relaxed">
        Determine como este produto deve aparecer nos resultados orgânicos de pesquisa no celular e no computador.
      </p>

      <div class="grid grid-cols-1 2xl:grid-cols-12 gap-6 items-start">
        <!-- Preview Column: First on mobile/laptop, Right on widescreen (2xl) -->
        <div class="order-1 2xl:order-2 2xl:col-span-6 space-y-3 min-w-0">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-xs font-semibold uppercase tracking-[0.12em] text-foreground">
              Pré-visualização no Google
            </p>

            <div role="group" aria-label="Modo de visualização no Google" class="inline-flex items-center rounded-xl border border-gold-light/50 bg-surface/65 p-1 gap-1">
              <button type="button" class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer" :aria-pressed="previewMode === 'mobile'" :class="previewMode === 'mobile' ? 'bg-primary text-primary-foreground shadow-warm-sm' : 'text-muted-foreground hover:text-foreground'" @click="previewMode = 'mobile'">
                <Smartphone class="size-3.5" aria-hidden="true" />
                <span>Celular</span>
              </button>

              <button type="button" class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer" :aria-pressed="previewMode === 'desktop'" :class="previewMode === 'desktop' ? 'bg-primary text-primary-foreground shadow-warm-sm' : 'text-muted-foreground hover:text-foreground'" @click="previewMode = 'desktop'">
                <Monitor class="size-3.5" aria-hidden="true" />
                <span>Desktop</span>
              </button>
            </div>
          </div>

          <div class="rounded-2xl border border-gold-light/30 bg-surface/35 p-4">
            <!-- Mobile SERP Card -->
            <div class="mx-auto w-full max-w-[380px] rounded-2xl border border-black/10 bg-white p-4 shadow-warm-sm space-y-2.5 font-sans" v-if="previewMode === 'mobile'">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="size-7 rounded-full bg-white border border-black/10 p-1 overflow-hidden flex items-center justify-center shrink-0" aria-hidden="true">
                    <img src="/storefront-favicon.png" alt="Sagrada Família" class="size-full object-contain" />
                  </span>

                  <div class="min-w-0 leading-tight">
                    <p class="text-xs font-medium text-[#202124] truncate">
                      Sagrada Família
                    </p>
                    <p class="text-[11px] text-[#4d5156] truncate">
                      sagradafamilia.com.br &rsaquo; p &rsaquo; {{ slug || 'novo-produto' }}
                    </p>
                  </div>
                </div>

                <MoreVertical class="size-4 text-[#70757a] shrink-0" aria-hidden="true" />
              </div>

              <p class="text-[17px] leading-snug font-normal text-[#1a0dab] line-clamp-2">
                {{ effectiveTitle || 'Nome do Produto | Sagrada Família' }}
              </p>

              <div class="flex items-start justify-between gap-3">
                <p class="flex-1 text-[13px] leading-relaxed text-[#4d5156] line-clamp-4">
                  {{ effectiveDescription || 'Forneça uma descrição SEO ou descrição curta para destacar esta peça nos resultados de busca.' }}
                </p>

                <img class="size-[84px] rounded-xl object-cover border border-black/10 bg-white shrink-0" v-if="coverImageUrl" :src="coverImageUrl" :alt="fallbackName || 'Capa do produto'" />
              </div>

              <div class="flex flex-wrap items-center gap-x-8 gap-y-2 pt-2 border-t border-black/5 text-xs">
                <div class="space-y-0.5" v-if="formattedPriceLabel">
                  <p class="font-medium text-[#202124]">Preço</p>
                  <p class="text-[#4d5156] tabular-nums">{{ formattedPriceLabel }}</p>
                </div>

                <div class="space-y-0.5">
                  <p class="font-medium text-[#202124]">Disponibilidade</p>
                  <p :class="isInStock ? 'text-emerald-700' : 'text-[#4d5156]'">
                    {{ isInStock ? 'Em estoque' : 'Esgotado' }}
                  </p>
                </div>
              </div>
            </div>

            <!-- Desktop SERP Card -->
            <div class="w-full rounded-2xl border border-black/10 bg-white p-4 shadow-warm-sm space-y-2 font-sans" v-else>
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="size-7 rounded-full bg-white border border-black/10 p-1 overflow-hidden flex items-center justify-center shrink-0" aria-hidden="true">
                    <img src="/storefront-favicon.png" alt="Sagrada Família" class="size-full object-contain" />
                  </span>

                  <div class="min-w-0 leading-tight">
                    <p class="text-xs font-medium text-[#202124] truncate">
                      Sagrada Família
                    </p>
                    <p class="text-[11px] text-[#4d5156] truncate">
                      https://sagradafamilia.com.br &rsaquo; p &rsaquo; {{ slug || 'novo-produto' }}
                    </p>
                  </div>
                </div>

                <MoreVertical class="size-4 text-[#70757a] shrink-0" aria-hidden="true" />
              </div>

              <div class="flex items-start justify-between gap-4">
                <div class="flex-1 min-w-0 space-y-1">
                  <p class="text-[18px] leading-snug font-normal text-[#1a0dab] line-clamp-1">
                    {{ effectiveTitle || 'Nome do Produto | Sagrada Família' }}
                  </p>

                  <p class="text-[13px] leading-relaxed text-[#4d5156] line-clamp-2">
                    {{ effectiveDescription || 'Forneça uma descrição SEO ou descrição curta para destacar esta peça nos resultados de busca.' }}
                  </p>

                  <p class="text-xs text-[#70757a] pt-0.5 tabular-nums">
                    {{ desktopRichSnippetLine }}
                  </p>
                </div>

                <img class="size-[88px] rounded-xl object-cover border border-black/10 bg-white shrink-0" v-if="coverImageUrl" :src="coverImageUrl" :alt="fallbackName || 'Capa do produto'" />
              </div>
            </div>
          </div>
        </div>

        <!-- Fields Column: Below on mobile/laptop, Left on widescreen (2xl) -->
        <div class="order-2 2xl:order-1 2xl:col-span-6 space-y-4 min-w-0">
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <Label for="product-seo-title" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Título SEO
                </Label>

                <AiGeneratedBadge v-if="aiGeneratedFields?.seoTitle" />
              </div>

              <span class="text-[11px] tabular-nums" :class="titleCounterClass">
                {{ seoTitle.trim().length > 0 ? `${ seoTitle.trim().length }/${ SEO_TITLE_RECOMMENDED_MAX_LENGTH }` : `Automático (${ effectiveTitle.length }/${ SEO_TITLE_RECOMMENDED_MAX_LENGTH })` }}
              </span>
            </div>

            <Input id="product-seo-title" type="text" class="h-10 rounded-xl border-gold-light/50 bg-background" v-model="seoTitle" :placeholder="defaultSeoTitle || 'Nome do Produto | Sagrada Família'" />

            <div class="h-1.5 w-full rounded-full bg-surface overflow-hidden" aria-hidden="true">
              <div class="h-full rounded-full transition-all duration-200 motion-reduce:transition-none" :class="titleMeterClass" :style="{ width: titleProgressWidth }" />
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <Label for="product-seo-description" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Descrição SEO
                </Label>

                <AiGeneratedBadge v-if="aiGeneratedFields?.seoDescription" />
              </div>

              <span class="text-[11px] tabular-nums" :class="descriptionCounterClass">
                {{ seoDescription.trim().length > 0 ? `${ seoDescription.trim().length }/${ SEO_DESCRIPTION_RECOMMENDED_MAX_LENGTH }` : `Automático (${ effectiveDescription.length }/${ SEO_DESCRIPTION_RECOMMENDED_MAX_LENGTH })` }}
              </span>
            </div>

            <Textarea id="product-seo-description" rows="4" v-model="seoDescription" :placeholder="fallbackShortDescription || 'Será preenchida automaticamente com a descrição curta do produto'" />

            <div class="h-1.5 w-full rounded-full bg-surface overflow-hidden" aria-hidden="true">
              <div class="h-full rounded-full transition-all duration-200 motion-reduce:transition-none" :class="descriptionMeterClass" :style="{ width: descriptionProgressWidth }" />
            </div>
          </div>
        </div>
      </div>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { ChevronDown, Globe, Monitor, MoreVertical, Smartphone } from '@lucide/vue';
  import { SEO_DESCRIPTION_RECOMMENDED_MAX_LENGTH, SEO_DESCRIPTION_RECOMMENDED_MIN_LENGTH, SEO_TITLE_RECOMMENDED_MAX_LENGTH, SEO_TITLE_RECOMMENDED_MIN_LENGTH, type AiGeneratedFieldFlags } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Card, CardContent } from '@sagrada-familia/ui/card';
  import { Input } from '@sagrada-familia/ui/input';
  import { Label } from '@sagrada-familia/ui/label';
  import AiGeneratedBadge from '@/components/products/editor/AiGeneratedBadge.vue';
  import { Textarea } from '@/components/ui/textarea';
  import { usePersistedState } from '@/composables/usePersistedState';
  import { formatCurrencyCents } from '@/lib/products';

  const props = defineProps<{
    fallbackName: string;
    fallbackShortDescription: string;
    slug: string;
    coverImageUrl?: string;
    priceRange?: { minCents: number; maxCents: number; hasRange: boolean };
    effectiveStock?: number | null;
    aiGeneratedFields?: Pick<AiGeneratedFieldFlags, 'seoTitle' | 'seoDescription'>;
  }>();

  const seoTitle = defineModel<string>( 'seoTitle', { required: true } );
  const seoDescription = defineModel<string>( 'seoDescription', { required: true } );

  const isOpen = usePersistedState<boolean>( 'sf_admin_card_seo_open', false );
  const previewMode = usePersistedState<'mobile' | 'desktop'>( 'sf_admin_seo_preview_mode', 'mobile' );

  const hasCustomSeo = computed( () => {
    return seoTitle.value.trim().length > 0 || seoDescription.value.trim().length > 0;
  } );

  const defaultSeoTitle = computed( () => {
    const cleanName = props.fallbackName.trim();
    return cleanName ? `${ cleanName } | Sagrada Família` : '';
  } );

  const effectiveTitle = computed( () => {
    return seoTitle.value.trim() || defaultSeoTitle.value;
  } );

  const effectiveDescription = computed( () => {
    return seoDescription.value.trim() || props.fallbackShortDescription.trim();
  } );

  const formattedPriceLabel = computed( () => {
    if ( !props.priceRange || props.priceRange.minCents <= 0 ) {
      return '';
    }

    if ( props.priceRange.hasRange ) {
      return `A partir de ${ formatCurrencyCents( props.priceRange.minCents ) }`;
    }

    return formatCurrencyCents( props.priceRange.minCents );
  } );

  const isInStock = computed( () => props.effectiveStock === null || props.effectiveStock === undefined || props.effectiveStock > 0 );

  const desktopRichSnippetLine = computed( () => {
    const parts: string[] = [];
    if ( formattedPriceLabel.value ) {
      parts.push( formattedPriceLabel.value );
    }
    parts.push( isInStock.value ? 'Em estoque' : 'Esgotado' );
    return parts.join( ' · ' );
  } );

  const titleProgressWidth = computed( () => `${ Math.min( 100, Math.round( ( effectiveTitle.value.length / SEO_TITLE_RECOMMENDED_MAX_LENGTH ) * 100 ) ) }%` );

  const titleMeterClass = computed( () => {
    const len = effectiveTitle.value.length;
    if ( len === 0 ) {
      return 'bg-gold-light/30';
    }
    if ( len < SEO_TITLE_RECOMMENDED_MIN_LENGTH ) {
      return 'bg-amber-500';
    }
    if ( len <= SEO_TITLE_RECOMMENDED_MAX_LENGTH ) {
      return 'bg-emerald-600';
    }
    return 'bg-destructive';
  } );

  const titleCounterClass = computed( () => {
    const len = effectiveTitle.value.length;
    if ( len === 0 ) {
      return 'text-muted-foreground';
    }
    if ( len < SEO_TITLE_RECOMMENDED_MIN_LENGTH ) {
      return 'text-amber-700 font-medium';
    }
    if ( len <= SEO_TITLE_RECOMMENDED_MAX_LENGTH ) {
      return 'text-emerald-700 font-medium';
    }
    return 'text-destructive font-semibold';
  } );

  const descriptionProgressWidth = computed( () => `${ Math.min( 100, Math.round( ( effectiveDescription.value.length / SEO_DESCRIPTION_RECOMMENDED_MAX_LENGTH ) * 100 ) ) }%` );

  const descriptionMeterClass = computed( () => {
    const len = effectiveDescription.value.length;
    if ( len === 0 ) {
      return 'bg-gold-light/30';
    }
    if ( len < SEO_DESCRIPTION_RECOMMENDED_MIN_LENGTH ) {
      return 'bg-amber-500';
    }
    if ( len <= SEO_DESCRIPTION_RECOMMENDED_MAX_LENGTH ) {
      return 'bg-emerald-600';
    }
    return 'bg-destructive';
  } );

  const descriptionCounterClass = computed( () => {
    const len = effectiveDescription.value.length;
    if ( len === 0 ) {
      return 'text-muted-foreground';
    }
    if ( len < SEO_DESCRIPTION_RECOMMENDED_MIN_LENGTH ) {
      return 'text-amber-700 font-medium';
    }
    if ( len <= SEO_DESCRIPTION_RECOMMENDED_MAX_LENGTH ) {
      return 'text-emerald-700 font-medium';
    }
    return 'text-destructive font-semibold';
  } );
</script>
