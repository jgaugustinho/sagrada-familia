<template>
  <Dialog :open="open" @update:open="handleOpenChange">
    <DialogContent class="sm:max-w-3xl md:max-w-4xl p-0 gap-0 overflow-hidden bg-card text-foreground">
      <DialogHeader class="border-b border-gold-light/25 bg-surface/45 px-6 py-4 pr-12 text-left space-y-2.5">
        <div class="flex items-center gap-3">
          <span class="size-9 rounded-xl bg-primary/15 border border-gold-light/45 text-gold-dark flex items-center justify-center shrink-0 shadow-warm-sm" aria-hidden="true">
            <Sparkles class="size-4" />
          </span>

          <div class="min-w-0">
            <DialogTitle class="font-serif text-xl font-semibold tracking-tight text-foreground">
              Assistente editorial de IA
            </DialogTitle>

            <DialogDescription class="text-xs text-muted-foreground">
              Gere descrições, dados de SEO e sugestões de categorias a partir do nome, imagem e detalhes do produto.
            </DialogDescription>
          </div>
        </div>

        <!-- 3-Step Flow Indicator -->
        <ol class="flex flex-wrap items-center gap-2 text-[11px] font-semibold" aria-label="Etapas da geração">
          <li class="inline-flex items-center gap-1.5" v-for="( item, index ) in STEP_ITEMS" :key="item.key">
            <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 transition-colors" :class="getStepPillClass( item.key )">
              <Check class="size-3" aria-hidden="true" v-if="isStepCompleted( item.key )" />
              <span class="tabular-nums" v-else>{{ index + 1 }}.</span>
              <span>{{ item.label }}</span>
            </span>

            <ChevronRight class="size-3 text-muted-foreground/60" aria-hidden="true" v-if="index < STEP_ITEMS.length - 1" />
          </li>
        </ol>
      </DialogHeader>

      <!-- Stage 1: Configure Inputs & Output Fields -->
      <template v-if="step === 'configure'">
        <div class="max-h-[calc(100vh-15rem)] overflow-y-auto px-6 py-5 space-y-5">
          <!-- Product Name Context Banner -->
          <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-light/40 bg-surface/45 px-3.5 py-2.5">
            <div class="flex items-center gap-2 min-w-0">
              <Tag class="size-3.5 text-gold-dark shrink-0" aria-hidden="true" />
              <span class="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground shrink-0">
                Produto
              </span>
              <span class="text-sm font-semibold text-foreground truncate">
                {{ trimmedProductName }}
              </span>
            </div>

            <span class="text-[11px] text-muted-foreground">
              Usado como contexto principal
            </span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-[300px_minmax(0,1fr)] gap-6 items-start">
            <!-- Left Column: Parent Gallery Image Picker (Max 4) -->
            <ProductAiReferenceImagesPicker :gallery-images="galleryImages" :selected-count="selectedImages.length" :max-images="PRODUCT_AI_MAX_REFERENCE_IMAGES" :is-gallery-image-selected="isGalleryImageSelected" @toggle-gallery="toggleGalleryImage" @clear-all="clearReferenceImages" />

            <!-- Right Column: Additional Information & Field Checkboxes -->
            <div class="space-y-5 min-w-0">
              <!-- Additional Information -->
              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <Label for="ai-additional-info" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Informações adicionais para a IA
                  </Label>

                  <span class="text-[11px] tabular-nums" :class="additionalInfo.length >= ADDITIONAL_INFO_WARNING_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
                    {{ additionalInfo.length }}/{{ PRODUCT_AI_ADDITIONAL_INFO_MAX_LENGTH }}
                  </span>
                </div>

                <Textarea id="ai-additional-info" rows="5" placeholder="Ex.: Resina importada de 30cm, pintura à mão com detalhes dourados. Informe material, dimensões, acabamento, devoção ou ocasião de presente." :maxlength="PRODUCT_AI_ADDITIONAL_INFO_MAX_LENGTH" v-model="additionalInfo" />
              </div>

              <!-- Target Fields Checkboxes -->
              <div class="space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      Campos para gerar
                    </span>

                    <Badge variant="outline" class="rounded-full border-gold-light/55 bg-surface/65 px-2 py-0 text-[10px] font-semibold text-foreground tabular-nums">
                      {{ selectedFieldCount }}/{{ FIELD_OPTIONS.length }}
                    </Badge>
                  </div>

                  <button type="button" class="text-xs font-semibold text-gold-dark hover:text-primary transition-colors cursor-pointer" @click="toggleAllFields">
                    {{ allFieldsSelected ? 'Desmarcar todos' : 'Selecionar todos' }}
                  </button>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label class="flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-colors cursor-pointer" v-for="option in FIELD_OPTIONS" :key="option.key" :for="`ai-field-${ option.key }`" :class="selectedFields[ option.key ] ? 'border-primary/45 bg-primary/[0.06]' : 'border-gold-light/40 bg-background/70 hover:bg-surface/40'">
                    <Checkbox class="cursor-pointer" :id="`ai-field-${ option.key }`" :model-value="selectedFields[ option.key ]" @update:model-value="setFieldSelected( option.key, Boolean( $event ) )" />

                    <span class="flex items-center gap-1.5 min-w-0 text-xs font-semibold text-foreground">
                      <component class="size-3.5 text-gold-dark shrink-0" aria-hidden="true" :is="option.icon" />
                      <span class="truncate">{{ option.label }}</span>
                    </span>
                  </label>
                </div>

                <p role="alert" class="text-xs font-medium text-destructive" v-if="selectedFieldCount === 0">
                  Selecione ao menos um campo para gerar sugestões com a IA.
                </p>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter class="border-t border-gold-light/25 bg-surface/40 px-6 py-4 flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="handleOpenChange( false )">
            Cancelar
          </Button>

          <Button type="button" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm btn-sheen cursor-pointer" :disabled="selectedFieldCount === 0" @click="startGeneration">
            <Sparkles class="size-4" aria-hidden="true" />
            <span>Gerar conteúdo com IA</span>
          </Button>
        </DialogFooter>
      </template>

      <!-- Stage 2: AI Generation Progress -->
      <template v-else-if="step === 'generating'">
        <div aria-live="polite" class="px-6 py-6">
          <div class="grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] gap-6 items-start">
            <!-- Left Column: Product & Reference Images Preview (1:1 Squares) -->
            <div class="rounded-2xl border border-gold-light/40 bg-surface/40 p-3.5 space-y-3 shadow-warm-sm">
              <div class="w-full aspect-square rounded-xl border border-gold-light/40 bg-white overflow-hidden" v-if="selectedImages.length === 1">
                <img class="size-full object-cover select-none" draggable="false" :src="selectedImages[ 0 ]?.url" :alt="`Imagem selecionada para ${ trimmedProductName }`" />
              </div>

              <div class="grid grid-cols-2 gap-2" v-else-if="selectedImages.length === 2 || selectedImages.length >= 4">
                <div class="aspect-square rounded-xl border border-gold-light/40 bg-white overflow-hidden" v-for="( image, idx ) in selectedImages" :key="image.id">
                  <img class="size-full object-cover select-none" draggable="false" :src="image.url" :alt="`Referência ${ idx + 1 } para ${ trimmedProductName }`" />
                </div>
              </div>

              <div class="space-y-2" v-else-if="selectedImages.length === 3">
                <div class="w-full aspect-square rounded-xl border border-gold-light/40 bg-white overflow-hidden">
                  <img class="size-full object-cover select-none" draggable="false" :src="selectedImages[ 0 ]?.url" :alt="`Referência 1 para ${ trimmedProductName }`" />
                </div>

                <div class="grid grid-cols-2 gap-2">
                  <div class="aspect-square rounded-xl border border-gold-light/40 bg-white overflow-hidden" v-for="( image, idx ) in selectedImages.slice( 1 )" :key="image.id">
                    <img class="size-full object-cover select-none" draggable="false" :src="image.url" :alt="`Referência ${ idx + 2 } para ${ trimmedProductName }`" />
                  </div>
                </div>
              </div>

              <div class="w-full aspect-square rounded-xl border border-gold-light/35 bg-card flex items-center justify-center" v-else>
                <div class="flex flex-col items-center gap-2 p-4 text-center text-gold-dark">
                  <span class="size-12 rounded-2xl bg-primary/10 border border-gold-light/45 flex items-center justify-center animate-pulse motion-reduce:animate-none" aria-hidden="true">
                    <Sparkles class="size-6" />
                  </span>
                  <span class="text-[11px] font-medium text-muted-foreground">
                    Sem imagens selecionadas
                  </span>
                </div>
              </div>

              <div class="space-y-0.5 px-0.5">
                <p class="text-xs font-semibold text-foreground leading-snug line-clamp-2" :title="trimmedProductName">
                  {{ trimmedProductName }}
                </p>

                <p class="text-[11px] text-muted-foreground tabular-nums">
                  {{ referenceImagesSummary || 'Somente título e informações adicionais' }}
                </p>
              </div>
            </div>

            <!-- Right Column: Progress Card, Field Checklist & Context -->
            <div class="space-y-4 min-w-0">
              <div class="rounded-2xl border border-gold-light/40 bg-surface/35 p-5 space-y-4">
                <div class="space-y-2.5">
                  <div class="flex items-center justify-between gap-3">
                    <span class="inline-flex items-center gap-2 text-sm font-semibold text-foreground min-w-0">
                      <Loader2 class="size-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                      <span class="truncate">{{ currentStageMessage }}</span>
                    </span>

                    <span class="rounded-full border border-gold-light/45 bg-card px-2.5 py-0.5 text-xs font-semibold text-gold-dark tabular-nums shrink-0">
                      {{ Math.round( progressPercent ) }}%
                    </span>
                  </div>

                  <Progress class="h-2.5" :model-value="progressPercent" />
                </div>

                <ul class="grid grid-cols-1 sm:grid-cols-2 gap-2.5" aria-label="Progresso por campo">
                  <li class="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition-colors" v-for="item in selectedFieldOptions" :key="item.key" :class="result ? 'border-emerald-600/35 bg-emerald-500/[0.06] text-emerald-900' : 'border-gold-light/40 bg-card/80 text-foreground'">
                    <span class="inline-flex items-center gap-2 min-w-0">
                      <component class="size-3.5 text-gold-dark shrink-0" aria-hidden="true" :is="item.icon" />
                      <span class="truncate font-medium">{{ item.label }}</span>
                    </span>

                    <CheckCircle2 class="size-3.5 text-emerald-700 shrink-0" aria-hidden="true" v-if="result" />
                    <Loader2 class="size-3.5 animate-spin text-primary shrink-0" aria-hidden="true" v-else />
                  </li>
                </ul>
              </div>

              <div class="rounded-xl border border-gold-light/30 bg-surface/25 px-4 py-3 space-y-1" v-if="additionalInfo.trim().length > 0">
                <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Contexto adicional considerado
                </p>
                <p class="text-xs text-foreground/80 leading-relaxed line-clamp-3">
                  {{ additionalInfo.trim() }}
                </p>
              </div>

              <p class="text-xs text-muted-foreground px-1" v-else>
                Analisando o título e as imagens selecionadas para redigir sugestões fiéis à peça.
              </p>
            </div>
          </div>
        </div>

        <DialogFooter class="border-t border-gold-light/25 bg-surface/40 px-6 py-4 flex-row justify-end">
          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="cancelGeneration">
            Cancelar geração
          </Button>
        </DialogFooter>
      </template>

      <!-- Stage 3: Results & Field-by-Field / Bulk Acceptance -->
      <template v-else-if="step === 'results' && result">
        <!-- Context Strip with Selected Reference Images -->
        <div class="border-b border-gold-light/25 bg-surface/35 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="size-14 rounded-xl border border-gold-light/45 bg-white overflow-hidden shadow-warm-sm flex items-center justify-center shrink-0" v-if="selectedImages.length <= 1">
              <img class="size-full object-cover select-none" draggable="false" v-if="selectedImages[ 0 ]" :src="selectedImages[ 0 ].url" :alt="`Imagem de referência para ${ trimmedProductName }`" />
              <Sparkles class="size-5 text-gold-dark" aria-hidden="true" v-else />
            </div>

            <div class="flex items-center gap-1.5 shrink-0" v-else>
              <div class="size-12 rounded-xl border border-gold-light/45 bg-white overflow-hidden shadow-warm-sm" v-for="( image, idx ) in selectedImages" :key="image.id">
                <img class="size-full object-cover select-none" draggable="false" :src="image.url" :alt="`Referência ${ idx + 1 } para ${ trimmedProductName }`" />
              </div>
            </div>

            <div class="min-w-0 space-y-0.5">
              <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Sugestões para
              </p>

              <p class="text-sm font-semibold text-foreground truncate">
                {{ trimmedProductName }}
              </p>

              <p class="text-[11px] text-muted-foreground truncate" v-if="referenceImagesSummary">
                {{ referenceImagesSummary }}
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <Badge variant="outline" class="rounded-full border-gold-light/55 bg-card px-2.5 py-0.5 text-[11px] font-semibold text-foreground tabular-nums">
              {{ applicableFieldCount > 0 ? `${ appliedCount } de ${ applicableFieldCount } aplicados` : 'Nenhuma alteração necessária' }}
            </Badge>

            <Button type="button" variant="outline" size="sm" class="h-8 rounded-xl border-gold-light/55 bg-background px-3 text-xs font-semibold text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="returnToConfigure">
              <RotateCcw class="size-3.5 text-gold-dark" aria-hidden="true" />
              <span>Voltar e ajustar</span>
            </Button>
          </div>
        </div>

        <!-- Generated Suggestion Cards -->
        <div class="max-h-[calc(100vh-20rem)] overflow-y-auto px-6 py-5 space-y-4">
          <!-- Short Description -->
          <ProductAiSuggestionCard title="Descrição curta" v-if="result.shortDescription !== undefined" :icon="AlignLeft" :applied="appliedFields.shortDescription" :will-overwrite="hasExistingShortDescription" :meta-label="`${ result.shortDescription.length }/${ PRODUCT_SHORT_DESCRIPTION_RECOMMENDED_LENGTH }`" :meta-tone="result.shortDescription.length <= PRODUCT_SHORT_DESCRIPTION_RECOMMENDED_LENGTH ? 'default' : 'warn'" @accept="acceptField( 'shortDescription' )">
            <p class="rounded-xl border border-gold-light/25 bg-surface/35 px-3.5 py-3 text-sm leading-relaxed text-foreground">
              {{ result.shortDescription }}
            </p>
          </ProductAiSuggestionCard>

          <!-- Long Description -->
          <ProductAiSuggestionCard title="Descrição longa" v-if="result.longDescriptionHtml !== undefined" :icon="FileText" :applied="appliedFields.longDescriptionHtml" :will-overwrite="hasExistingLongDescription" @accept="acceptField( 'longDescriptionHtml' )">
            <SafeHtmlPreview :html="result.longDescriptionHtml" />
          </ProductAiSuggestionCard>

          <!-- SEO Title -->
          <ProductAiSuggestionCard title="Título SEO" v-if="result.seoTitle !== undefined" :icon="Globe" :applied="appliedFields.seoTitle" :unchanged="isSeoTitleUnchanged" :will-overwrite="hasExistingSeoTitle" :meta-label="`${ result.seoTitle.length }/${ SEO_TITLE_RECOMMENDED_MAX_LENGTH }`" :meta-tone="result.seoTitle.length <= SEO_TITLE_RECOMMENDED_MAX_LENGTH ? 'good' : 'warn'" @accept="acceptField( 'seoTitle' )">
            <div class="space-y-2">
              <p class="rounded-xl border border-gold-light/25 bg-surface/35 px-3.5 py-2.5 text-sm font-medium text-foreground">
                {{ result.seoTitle }}
              </p>

              <LengthMeter :length="result.seoTitle.length" :target="SEO_TITLE_RECOMMENDED_MAX_LENGTH" />
            </div>
          </ProductAiSuggestionCard>

          <!-- SEO Description -->
          <ProductAiSuggestionCard title="Descrição SEO" v-if="result.seoDescription !== undefined" :icon="Search" :applied="appliedFields.seoDescription" :will-overwrite="hasExistingSeoDescription" :meta-label="`${ result.seoDescription.length }/${ SEO_DESCRIPTION_RECOMMENDED_MAX_LENGTH }`" :meta-tone="result.seoDescription.length <= SEO_DESCRIPTION_RECOMMENDED_MAX_LENGTH ? 'good' : 'warn'" @accept="acceptField( 'seoDescription' )">
            <div class="space-y-2">
              <p class="rounded-xl border border-gold-light/25 bg-surface/35 px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
                {{ result.seoDescription }}
              </p>

              <LengthMeter :length="result.seoDescription.length" :target="SEO_DESCRIPTION_RECOMMENDED_MAX_LENGTH" />
            </div>
          </ProductAiSuggestionCard>

          <!-- Suggested Categories (Existing + New) -->
          <ProductAiSuggestionCard title="Categorias sugeridas" v-if="result.categories !== undefined" :icon="FolderTree" :applied="appliedFields.categories" :will-overwrite="hasExistingCategories" :can-accept="canAcceptCategories" :meta-label="categoriesMetaLabel" @accept="acceptField( 'categories' )">
            <div class="space-y-3">
              <!-- Existing Catalog Categories -->
              <div class="space-y-2" v-if="result.categories.existing.length > 0">
                <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Categorias do catálogo atual
                </p>

                <ul class="space-y-2">
                  <li class="rounded-xl border border-gold-light/30 bg-surface/35 px-3.5 py-2.5 space-y-2" v-for="category in result.categories.existing" :key="category.categoryId">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="text-sm font-semibold text-foreground">
                        {{ category.categoryName }}
                      </span>

                      <Badge variant="outline" class="rounded-full border-primary bg-primary/15 px-2 py-0 text-[10px] font-semibold text-gold-dark" v-if="category.isPrimaryParent">
                        <Star class="size-2.5 fill-primary text-primary" aria-hidden="true" />
                        <span>Principal</span>
                      </Badge>
                    </div>

                    <div class="flex flex-wrap items-center gap-1.5 pl-2 border-l-2 border-gold-light/40" v-if="category.subCategories.length > 0">
                      <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium" v-for="sub in category.subCategories" :key="sub.id" :class="sub.isPrimary ? 'border-primary bg-primary/15 font-semibold text-gold-dark' : 'border-gold-light/50 bg-card text-foreground'">
                        <span>{{ sub.name }}</span>

                        <span class="inline-flex items-center gap-0.5 text-[10px] font-semibold text-gold-dark" v-if="sub.isPrimary">
                          <Star class="size-2.5 fill-primary text-primary" aria-hidden="true" />
                          <span>Principal</span>
                        </span>
                      </span>
                    </div>
                  </li>
                </ul>
              </div>

              <div class="rounded-xl border border-gold-light/35 bg-surface/35 px-3.5 py-2.5 text-xs text-muted-foreground" v-else>
                Nenhuma categoria do catálogo atual foi sugerida para associação automática.
              </div>

              <!-- Suggested New Categories (Informational) -->
              <div class="rounded-xl border border-dashed border-primary/45 bg-primary/[0.05] px-3.5 py-3 space-y-1.5" v-if="result.categories.newCategories.length > 0">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold-dark">
                    <FolderPlus class="size-3.5" aria-hidden="true" />
                    <span>Nova categoria sugerida</span>
                  </span>

                  <Badge variant="outline" class="rounded-full border-primary/40 bg-primary/15 px-2 py-0 text-[10px] font-semibold text-gold-dark">
                    Nova
                  </Badge>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  <span class="rounded-full border border-primary/35 bg-card px-3 py-1 text-xs font-semibold text-foreground" v-for="suggestedNew in result.categories.newCategories" :key="suggestedNew.name">
                    {{ suggestedNew.parentCategoryName ? `${ suggestedNew.parentCategoryName } › ${ suggestedNew.name }` : suggestedNew.name }}
                  </span>
                </div>

                <p class="text-[11px] text-muted-foreground">
                  Sugestão informativa — não cadastrada no catálogo atual.
                </p>
              </div>
            </div>
          </ProductAiSuggestionCard>
        </div>

        <DialogFooter class="border-t border-gold-light/25 bg-surface/40 px-6 py-4 flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="handleOpenChange( false )">
            Fechar
          </Button>

          <Button type="button" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm btn-sheen cursor-pointer" v-if="remainingApplicableCount > 0" @click="acceptAllRemaining">
            <Sparkles class="size-4" aria-hidden="true" />
            <span>{{ appliedCount > 0 ? `Aceitar restantes (${ remainingApplicableCount })` : 'Aceitar todos' }}</span>
          </Button>

          <Button type="button" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm cursor-pointer" v-else @click="handleOpenChange( false )">
            <Check class="size-4" aria-hidden="true" />
            <span>Concluir</span>
          </Button>
        </DialogFooter>
      </template>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
  import type { Component, VNode } from 'vue';
  import { computed, Fragment, h, toRef } from 'vue';
  import { AlignLeft, Check, CheckCircle2, ChevronRight, FileText, FolderPlus, FolderTree, Globe, Loader2, RotateCcw, Search, Sparkles, Star, Tag } from '@lucide/vue';
  import { PRODUCT_AI_ADDITIONAL_INFO_MAX_LENGTH, PRODUCT_AI_MAX_REFERENCE_IMAGES, SEO_DESCRIPTION_RECOMMENDED_MAX_LENGTH, SEO_TITLE_RECOMMENDED_MAX_LENGTH, PRODUCT_SHORT_DESCRIPTION_RECOMMENDED_LENGTH, type AiApplyFieldPayload, type AiFieldKey } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Checkbox } from '@sagrada-familia/ui/checkbox';
  import { Label } from '@sagrada-familia/ui/label';
  import ProductAiReferenceImagesPicker from '@/components/products/editor/ProductAiReferenceImagesPicker.vue';
  import ProductAiSuggestionCard from '@/components/products/editor/ProductAiSuggestionCard.vue';
  import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
  import { Progress } from '@/components/ui/progress';
  import { Textarea } from '@/components/ui/textarea';
  import { useProductAiGenerator, type AiDialogStep, type AiGalleryImageOption, type ProductAiCurrentValues } from '@/composables/useProductAiGenerator';

  interface FieldOption {
    key: AiFieldKey;
    label: string;
    icon: Component;
  }

  const ADDITIONAL_INFO_WARNING_LENGTH = Math.round( PRODUCT_AI_ADDITIONAL_INFO_MAX_LENGTH * 0.9 );

  const SAFE_PREVIEW_TAGS = new Set( [ 'p', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'strong', 'b', 'em', 'i', 'u', 'br', 'hr' ] );

  const renderSafeNode = ( node: ChildNode, key: number ): VNode | string | null => {
    if ( node.nodeType === Node.TEXT_NODE ) {
      return node.textContent;
    }

    if ( node.nodeType !== Node.ELEMENT_NODE ) {
      return null;
    }

    const tag = ( node as Element ).tagName.toLowerCase();
    const children = Array.from( node.childNodes )
      .map( ( child, idx ) => renderSafeNode( child, idx ) )
      .filter( ( child ): child is VNode | string => child !== null );

    if ( !SAFE_PREVIEW_TAGS.has( tag ) ) {
      return children.length > 0 ? h( Fragment, { key }, children ) : null;
    }

    return h( tag, { key }, children );
  };

  const SafeHtmlPreview = ( { html }: { html: string } ) => {
    const doc = new DOMParser().parseFromString( html, 'text/html' );
    const children = Array.from( doc.body.childNodes )
      .map( ( child, idx ) => renderSafeNode( child, idx ) )
      .filter( ( child ): child is VNode | string => child !== null );

    return h(
      'div',
      { class: 'ai-html-preview rounded-xl border border-gold-light/25 bg-surface/35 px-4 py-3.5 text-sm leading-relaxed text-foreground' },
      children
    );
  };

  const LengthMeter = ( { length, target }: { length: number; target: number } ) => {
    const fillClass = length <= target ? 'bg-emerald-600' : 'bg-amber-500';
    const fillWidth = `${ Math.min( 100, Math.round( ( length / target ) * 100 ) ) }%`;

    return h( 'div', { 'class': 'h-1.5 w-full rounded-full bg-surface overflow-hidden', 'aria-hidden': 'true' }, [
      h( 'div', { class: [ 'h-full rounded-full transition-all', fillClass ], style: { width: fillWidth } } )
    ] );
  };

  const STEP_ITEMS: readonly { key: AiDialogStep; label: string }[] = [
    { key: 'configure', label: 'Configurar' },
    { key: 'generating', label: 'Gerando' },
    { key: 'results', label: 'Revisar' }
  ];

  const FIELD_OPTIONS: readonly FieldOption[] = [
    {
      key: 'shortDescription',
      label: 'Descrição curta',
      icon: AlignLeft
    },
    {
      key: 'longDescriptionHtml',
      label: 'Descrição longa',
      icon: FileText
    },
    {
      key: 'seoTitle',
      label: 'Título SEO',
      icon: Globe
    },
    {
      key: 'seoDescription',
      label: 'Descrição SEO',
      icon: Search
    },
    {
      key: 'categories',
      label: 'Categorias sugeridas',
      icon: FolderTree
    }
  ];

  const FIELD_LABELS = Object.fromEntries( FIELD_OPTIONS.map( ( option ) => [ option.key, option.label ] ) ) as Record<AiFieldKey, string>;

  const props = defineProps<{
    open: boolean;
    productName: string;
    galleryImages: AiGalleryImageOption[];
    currentValues: ProductAiCurrentValues;
  }>();

  const emit = defineEmits<{
    'update:open': [ value: boolean ];
    'apply-field': [ payload: AiApplyFieldPayload ];
  }>();

  const { step, selectedImages, additionalInfo, selectedFields, progressPercent, currentStageMessage, result, appliedFields, trimmedProductName, selectedFieldCount, allFieldsSelected, hasExistingShortDescription, hasExistingLongDescription, hasExistingSeoTitle, hasExistingSeoDescription, hasExistingCategories, isSeoTitleUnchanged, canAcceptCategories, categoriesMetaLabel, applicableFieldCount, appliedCount, remainingApplicableCount, isStepCompleted, isGalleryImageSelected, toggleGalleryImage, clearReferenceImages, setFieldSelected, toggleAllFields, startGeneration, cancelGeneration, returnToConfigure, acceptField, acceptAllRemaining } = useProductAiGenerator( {
    open: toRef( props, 'open' ),
    productName: toRef( props, 'productName' ),
    galleryImages: toRef( props, 'galleryImages' ),
    currentValues: toRef( props, 'currentValues' ),
    fieldLabels: FIELD_LABELS,
    onApplyField: ( payload ) => emit( 'apply-field', payload )
  } );

  const selectedFieldOptions = computed<FieldOption[]>( () => {
    return FIELD_OPTIONS.filter( ( option ) => selectedFields[ option.key ] );
  } );

  const referenceImagesSummary = computed<string>( () => {
    const count = selectedImages.value.length;
    if ( count === 0 ) {
      return '';
    }

    if ( count === 1 ) {
      return selectedImages.value[ 0 ]?.isCover
        ? 'Imagem de referência: capa do produto'
        : 'Imagem de referência: foto da galeria';
    }

    return `${ count } imagens da galeria`;
  } );

  const getStepPillClass = ( targetStep: AiDialogStep ): string => {
    if ( targetStep === step.value ) {
      return 'border-primary/50 bg-primary/15 text-gold-dark';
    }

    if ( isStepCompleted( targetStep ) ) {
      return 'border-emerald-600/35 bg-emerald-500/10 text-emerald-800';
    }

    return 'border-gold-light/40 bg-background/80 text-muted-foreground';
  };

  const handleOpenChange = ( nextOpen: boolean ) => {
    emit( 'update:open', nextOpen );
  };
</script>

<style scoped>
  .ai-html-preview :deep(p) {
    margin-bottom: 0.65rem;
  }

  .ai-html-preview :deep(p:last-child) {
    margin-bottom: 0;
  }

  .ai-html-preview :deep(h2) {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 1.3rem;
    font-weight: 600;
    line-height: 1.25;
    margin-top: 0.75rem;
    margin-bottom: 0.35rem;
    color: hsl(var(--foreground));
  }

  .ai-html-preview :deep(h3) {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 1.12rem;
    font-weight: 600;
    line-height: 1.3;
    margin-top: 0.65rem;
    margin-bottom: 0.3rem;
    color: hsl(var(--gold-dark));
  }

  .ai-html-preview :deep(ul) {
    list-style-type: disc;
    padding-left: 1.35rem;
    margin-bottom: 0.65rem;
  }

  .ai-html-preview :deep(ol) {
    list-style-type: decimal;
    padding-left: 1.35rem;
    margin-bottom: 0.65rem;
  }

  .ai-html-preview :deep(li) {
    margin-bottom: 0.2rem;
  }

  .ai-html-preview :deep(blockquote) {
    border-left: 3px solid hsl(var(--primary));
    background-color: hsl(var(--card));
    border-radius: 0 0.5rem 0.5rem 0;
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-style: italic;
    font-size: 1.02rem;
    padding: 0.45rem 0.85rem;
    margin: 0.65rem 0 0;
    color: hsl(var(--foreground));
  }
</style>
