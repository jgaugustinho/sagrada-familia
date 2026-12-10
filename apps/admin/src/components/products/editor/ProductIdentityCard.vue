<template>
  <Card id="section-identity" class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
    <CardHeader class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gold-light/25 bg-dark text-background px-6 py-3.5">
      <div class="flex items-center gap-3 min-w-0">
        <span class="size-8 rounded-xl bg-gold-bright/15 border border-gold-bright/35 text-gold-bright flex items-center justify-center shrink-0" aria-hidden="true">
          <FileText class="size-4" />
        </span>

        <CardTitle class="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-snug text-background truncate">
          Nome, URL e Descrições Editoriais
        </CardTitle>
      </div>

      <!-- Future AI Content & Classification Generator Placeholder -->
      <TooltipProvider :delay-duration="200">
        <Tooltip>
          <TooltipTrigger :as-child="true">
            <Button type="button" variant="outline" size="sm" class="h-8 rounded-xl border-gold-bright/40 bg-background/10 px-3 text-xs font-semibold text-background hover:bg-background/15 hover:text-background shrink-0 cursor-not-allowed opacity-90" aria-disabled="true">
              <Sparkles class="size-3.5 text-gold-bright" aria-hidden="true" />
              <span>Gerar textos com IA</span>
              <Badge variant="outline" class="ml-0.5 rounded-full border-gold-bright/40 bg-gold-bright/15 px-1.5 py-0 text-[10px] font-semibold text-gold-bright">
                Em breve
              </Badge>
            </Button>
          </TooltipTrigger>

          <TooltipContent side="bottom" align="end" class="max-w-xs whitespace-normal leading-relaxed">
            Em breve: lerá o título e a imagem de capa para sugerir descrições, SEO, categorias/subcategorias, tags e atributos de filtro.
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </CardHeader>

    <CardContent class="p-6 space-y-5">
      <!-- Product Name -->
      <div class="space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <Label for="product-name" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Nome do produto <span class="text-destructive">*</span>
          </Label>

          <span class="text-[11px] tabular-nums" :class="name.length >= PRODUCT_NAME_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
            {{ name.length }}/{{ PRODUCT_NAME_MAX_LENGTH }}
          </span>
        </div>

        <Input id="product-name" type="text" placeholder="Ex.: Imagem Sagrada Família em Resina Importada 30cm" class="h-11 rounded-xl border-gold-light/50 bg-background text-base font-medium" :maxlength="PRODUCT_NAME_MAX_LENGTH" :class="errors.name ? 'border-destructive focus-visible:ring-destructive/30' : ''" :model-value="name" @update:model-value="emit( 'update:name', $event.slice( 0, PRODUCT_NAME_MAX_LENGTH ) )" />

        <p class="text-xs font-medium text-destructive" v-if="errors.name">
          {{ errors.name }}
        </p>
      </div>

      <!-- Friendly Slug -->
      <div class="space-y-1.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <Label for="product-slug" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Slug (URL amigável)
          </Label>

          <div class="flex flex-wrap items-center gap-2">
            <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold" :class="isSlugManual ? 'border-gold-light bg-surface text-foreground' : 'border-emerald-600/30 bg-emerald-500/10 text-emerald-800'">
              {{ isSlugManual ? 'Editado manualmente' : 'Gerado automaticamente' }}
            </Badge>

            <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold" v-if="slugAvailability === 'checking' || slugAvailability === 'available' || slugAvailability === 'taken'" :class="slugAvailability === 'taken' ? 'border-destructive/40 bg-destructive/10 text-destructive' : slugAvailability === 'available' ? 'border-emerald-600/30 bg-emerald-500/10 text-emerald-800' : 'border-gold-light/60 bg-surface text-muted-foreground'">
              <Loader2 class="size-2.5 animate-spin" aria-hidden="true" v-if="slugAvailability === 'checking'" />
              <span>{{ slugAvailability === 'checking' ? 'Verificando...' : slugAvailability === 'available' ? 'Disponível' : 'Já em uso' }}</span>
            </Badge>

            <button type="button" class="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:text-primary transition-colors cursor-pointer" v-if="isSlugManual" @click="emit( 'regenerateSlug' )">
              <RotateCcw class="size-3" aria-hidden="true" />
              <span>Sincronizar com nome</span>
            </button>

            <span class="text-[11px] tabular-nums" :class="slug.length >= PRODUCT_SLUG_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
              {{ slug.length }}/{{ PRODUCT_SLUG_MAX_LENGTH }}
            </span>
          </div>
        </div>

        <InputGroup class="h-10" :class="errors.slug || slugAvailability === 'taken' ? 'border-destructive focus-within:ring-destructive/30' : ''">
          <InputGroupAddon align="inline-start" class="hidden sm:flex">
            <InputGroupText class="font-mono text-xs text-muted-foreground">
              sagradafamilia.com.br/p/
            </InputGroupText>
          </InputGroupAddon>

          <InputGroupInput id="product-slug" type="text" placeholder="imagem-sagrada-familia-resina-30cm" class="font-mono text-xs sm:text-sm" :maxlength="PRODUCT_SLUG_MAX_LENGTH" :model-value="slug" @update:model-value="emit( 'update:slugManual', $event.slice( 0, PRODUCT_SLUG_MAX_LENGTH ) )" />
        </InputGroup>

        <p class="text-xs font-medium text-destructive" v-if="errors.slug || slugAvailability === 'taken'">
          {{ errors.slug || 'Este slug já está sendo usado por outro produto.' }}
        </p>
      </div>

      <!-- Short Description -->
      <div class="space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <Label for="product-short-description" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Descrição curta
          </Label>

          <span class="text-[11px] tabular-nums" :class="shortDescription.length > 240 ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
            {{ shortDescription.length }}/240
          </span>
        </div>

        <Textarea id="product-short-description" rows="3" placeholder="Resumo breve exibido logo abaixo do título na página do produto." :maxlength="PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH" :class="errors.shortDescription ? 'border-destructive focus-visible:ring-destructive/30' : ''" v-model="shortDescription" />

        <p class="text-xs font-medium text-destructive" v-if="errors.shortDescription">
          {{ errors.shortDescription }}
        </p>
      </div>

      <!-- Long Description (TipTap) -->
      <div class="space-y-1.5">
        <Label class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Descrição longa
        </Label>

        <RichTextEditor placeholder="Descreva a história da peça, devoção, materiais, acabamento e recomendações de uso." toolbar-aria-label="Formatação da descrição longa" v-model="longDescriptionHtml" />
      </div>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
  import { FileText, Loader2, RotateCcw, Sparkles } from '@lucide/vue';
  import { PRODUCT_NAME_MAX_LENGTH, PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH, PRODUCT_SLUG_MAX_LENGTH } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Card, CardContent, CardHeader, CardTitle } from '@sagrada-familia/ui/card';
  import { Input } from '@sagrada-familia/ui/input';
  import { Label } from '@sagrada-familia/ui/label';
  import RichTextEditor from '@/components/common/RichTextEditor.vue';
  import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
  import { Textarea } from '@/components/ui/textarea';
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
  import type { AvailabilityState } from '@/lib/product-editor';

  defineProps<{
    name: string;
    slug: string;
    isSlugManual: boolean;
    slugAvailability?: AvailabilityState;
    errors: Record<string, string>;
  }>();

  const emit = defineEmits<{
    'update:name': [ value: string ];
    'update:slugManual': [ value: string ];
    regenerateSlug: [];
  }>();

  const shortDescription = defineModel<string>( 'shortDescription', { required: true } );
  const longDescriptionHtml = defineModel<string>( 'longDescriptionHtml', { required: true } );
</script>
