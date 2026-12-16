<template>
  <div class="space-y-6">
    <PageHeader :eyebrow="isEditMode ? 'EDIÇÃO DE PRODUTO' : 'CADASTRO DE PRODUTO'" :title="pageTitle" :subtitle="pageSubtitle">
      <template v-if="isEditMode && !notFound && !isLoading && !loadError" #subtitle>
        <Badge variant="outline" class="rounded-full border-gold-light/60 bg-card/90 px-3 py-1 text-xs font-semibold text-gold-dark shadow-warm-sm">
          <Layers class="size-3.5" aria-hidden="true" v-if="form.hasVariants" />
          <Tag class="size-3.5" aria-hidden="true" v-else />
          <span>{{ editIdentityBadgeLabel }}</span>
        </Badge>
      </template>

      <template #actions>
        <Button variant="outline" class="rounded-xl border-gold-light/50 bg-background/90 text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" :as-child="true">
          <RouterLink :to="{ name: 'products' }">
            <ArrowLeft class="size-4 text-gold-dark" aria-hidden="true" />
            <span>Voltar para Produtos</span>
          </RouterLink>
        </Button>
      </template>
    </PageHeader>

    <!-- Loading State -->
    <Card class="bg-card/95 border-gold-light/35 shadow-warm-md py-0 gap-0" v-if="isLoading">
      <CardContent class="p-10 text-center space-y-3">
        <Loader2 class="size-8 animate-spin text-primary mx-auto" aria-hidden="true" />
        <p class="text-sm font-medium text-muted-foreground">
          Carregando dados do produto e catálogo...
        </p>
      </CardContent>
    </Card>

    <!-- Error State -->
    <Card class="relative overflow-hidden bg-card/95 border-gold-light/35 shadow-warm-md py-0 gap-0" v-else-if="loadError">
      <FolioCorners />

      <CardContent class="relative z-10 p-8 sm:p-10 text-center max-w-xl mx-auto space-y-4">
        <span class="mx-auto size-14 rounded-2xl bg-destructive/10 border border-destructive/30 text-destructive flex items-center justify-center shadow-warm-sm" aria-hidden="true">
          <AlertCircle class="size-6" />
        </span>

        <h2 class="font-serif text-2xl font-semibold text-foreground">
          Não foi possível carregar o editor
        </h2>

        <p class="text-sm text-muted-foreground leading-relaxed">
          {{ loadError }}
        </p>

        <div class="pt-2 flex flex-wrap items-center justify-center gap-2">
          <Button type="button" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm cursor-pointer" @click="reload">
            <RotateCcw class="size-4" aria-hidden="true" />
            <span>Tentar novamente</span>
          </Button>
        </div>
      </CardContent>
    </Card>

    <!-- Not Found State -->
    <Card class="relative overflow-hidden bg-card/95 border-gold-light/35 shadow-warm-md py-0 gap-0" v-else-if="notFound">
      <FolioCorners />

      <CardContent class="relative z-10 p-8 sm:p-10 text-center max-w-xl mx-auto space-y-4">
        <span class="mx-auto size-14 rounded-2xl bg-primary/10 border border-gold-light/45 text-gold-dark flex items-center justify-center shadow-warm-sm" aria-hidden="true">
          <PackageSearch class="size-6" />
        </span>

        <h2 class="font-serif text-2xl font-semibold text-foreground">
          Produto não encontrado no catálogo
        </h2>

        <p class="text-sm text-muted-foreground leading-relaxed">
          O item solicitado pode ter sido removido ou o endereço informado não corresponde a nenhum produto cadastrado.
        </p>

        <div class="pt-2">
          <Button class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm" :as-child="true">
            <RouterLink :to="{ name: 'products' }">
              <ArrowLeft class="size-4" aria-hidden="true" />
              <span>Retornar para Produtos</span>
            </RouterLink>
          </Button>
        </div>
      </CardContent>
    </Card>

    <!-- Main 2-Column Editorial Layout -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start" v-else>
      <!-- Left Primary Column (8 cols) -->
      <div class="xl:col-span-8 space-y-6 min-w-0" :inert="isSaving || isDuplicating" :class="isSaving || isDuplicating ? 'opacity-75 transition-opacity' : ''">
        <ProductIdentityCard v-model:short-description="form.shortDescription" v-model:long-description-html="form.longDescriptionHtml" :name="form.name" :slug="form.slug" :is-slug-manual="isSlugManual" :slug-availability="slugAvailability" :errors="validationErrors" :ai-generated-fields="aiGeneratedFields" :is-ai-key-missing="isAiKeyMissing" @update:name="form.name = $event" @update:slug-manual="setSlugManual" @regenerate-slug="regenerateSlug" @open-ai-generator="aiDialogOpen = true" />

        <ProductGalleryCard :images="form.images" :product-name="form.name" :error="validationErrors.images" @update:images="form.images = $event" @update:reading="setPhotoReading( 'gallery', $event )" />

        <ProductPricingVariantsCard :has-variants="form.hasVariants" :product-name="form.name" :price-cents="form.priceCents" :compare-at-price-cents="form.compareAtPriceCents" :sku="form.sku" :stock="form.stock" :track-stock="form.trackStock" :price-range="effectivePriceRangeCents" :effective-stock="effectiveStock" :available-attributes="availableAttributes" :variant-attribute="form.variantAttribute" :filter-attribute-ids="filterAttributeIds" :variants="form.variants" :images="form.images" :errors="validationErrors" @update:has-variants="form.hasVariants = $event" @update:price-cents="form.priceCents = $event" @update:compare-at-price-cents="form.compareAtPriceCents = $event" @update:stock="form.stock = $event" @update:track-stock="setTrackStock" @update:variant-attribute="form.variantAttribute = $event" @update:variants="form.variants = $event" @update:images="form.images = $event" @update:reading="setPhotoReading( 'variants', $event )" @move-attribute-from-filter="moveAttributeFromFilterToVariant" @sync-matrix="syncVariantMatrix" @apply-price-all="applyPriceToAllVariants" @apply-stock-all="applyStockToAllVariants" @set-all-active="setAllVariantsActive" />

        <ProductSeoCard v-model:seo-title="form.seoTitle" v-model:seo-description="form.seoDescription" :fallback-name="form.name" :fallback-short-description="form.shortDescription" :slug="normalizedSlug || form.slug" :cover-image-url="coverImageUrl" :price-range="effectivePriceRangeCents" :effective-stock="effectiveStock" :ai-generated-fields="aiGeneratedFields" />
      </div>

      <!-- Right Sidebar Column (4 cols) -->
      <aside class="xl:col-span-4 space-y-6 min-w-0">
        <ProductStatusCard :status="form.status" :saved-status="loadedProduct?.status" :is-edit-mode="isEditMode" :is-dirty="isDirty" :can-save-draft="canSaveDraft" :is-saving="isSaving" :is-duplicating="isDuplicating" :is-reading-photos="isReadingPhotos" :upload-progress="imageUploadProgress" :is-save-blocked="hasUnconfirmedSave" :validation-errors="validationErrors" :created-at="loadedProduct?.createdAt" :updated-at="loadedProduct?.updatedAt" @update:status="form.status = $event" @save="handlePrimaryHeaderAction" @duplicate="requestDuplicate" />

        <div class="space-y-6" :inert="isSaving || isDuplicating" :class="isSaving || isDuplicating ? 'opacity-75 transition-opacity' : ''">
          <ProductCategoriesCard :available-categories="availableCategories" :categories="form.categories" :error="validationErrors.categories" :is-ai-generated="aiGeneratedFields.categories" @update:categories="form.categories = $event" />

          <ProductFilterAttributesCard :available-attributes="availableAttributes" :filter-attributes="form.filterAttributes" :variant-attribute-id="variantAttributeId" @update:filter-attributes="form.filterAttributes = $event" />

          <ProductTagsCard :available-tags="availableTags" :tag-ids="form.tagIds" @update:tag-ids="form.tagIds = $event" />
        </div>
      </aside>
    </div>

    <!-- Unsaved Changes Leave Confirmation Dialog -->
    <Dialog :open="leaveDialogOpen" @update:open="handleLeaveDialogOpenUpdate">
      <DialogContent class="sm:max-w-xl">
        <DialogHeader class="pr-8">
          <DialogTitle>Alterações não salvas</DialogTitle>
          <DialogDescription>
            Você editou o produto <strong class="font-semibold text-foreground">{{ form.name.trim() || 'este produto' }}</strong> e ainda não salvou as últimas alterações. {{ isEditMode ? 'Deseja salvar as alterações antes de sair?' : 'Deseja salvar como rascunho antes de sair?' }}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter class="flex-col-reverse sm:flex-row sm:flex-wrap sm:justify-end gap-2">
          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" :disabled="isSaving || isDuplicating" @click="cancelLeave">
            Continuar editando
          </Button>

          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" v-if="isEditMode || canSaveDraft" :disabled="isSaving || isDuplicating || isReadingPhotos" @click="handleSaveAndLeave">
            {{ isEditMode ? 'Salvar alterações e sair' : 'Salvar rascunho e sair' }}
          </Button>

          <Button type="button" variant="destructive" class="rounded-xl font-semibold shadow-warm-sm cursor-pointer" :disabled="isSaving || isDuplicating" @click="confirmLeaveWithoutSaving">
            Sair sem salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <!-- Pre-Save Confirmations (Discarded Photos / Published Product URL Changes) -->
    <Dialog :open="confirmDialog.open" @update:open="handleConfirmDialogOpenUpdate">
      <DialogContent class="sm:max-w-xl">
        <DialogHeader class="pr-8">
          <DialogTitle>{{ confirmDialog.title }}</DialogTitle>
          <DialogDescription>{{ confirmDialog.description }}</DialogDescription>
        </DialogHeader>

        <ul class="space-y-2 text-sm" v-if="confirmDialog.items.length > 0">
          <li class="rounded-xl border border-amber-600/30 bg-amber-500/10 px-3.5 py-2.5 text-amber-950" v-for="( item, index ) in confirmDialog.items" :key="`${ item.label }-${ index }`">
            <span class="block text-xs font-semibold uppercase tracking-[0.12em] text-amber-900">{{ item.label }}</span>
            <span class="block font-mono text-xs break-all">{{ item.detail }}</span>
          </li>
        </ul>

        <DialogFooter class="flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="cancelConfirmDialog">
            {{ confirmDialog.cancelLabel }}
          </Button>

          <Button type="button" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm cursor-pointer" @click="acceptConfirmDialog">
            {{ confirmDialog.confirmLabel }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <!-- Unsaved Changes Duplicate Confirmation Dialog -->
    <Dialog :open="duplicateDialogOpen" @update:open="handleDuplicateDialogOpenUpdate">
      <DialogContent class="sm:max-w-xl">
        <DialogHeader class="pr-8">
          <DialogTitle>Alterações não salvas antes de duplicar</DialogTitle>
          <DialogDescription>
            O produto <strong class="font-semibold text-foreground">{{ form.name.trim() || 'atual' }}</strong> possui alterações ainda não salvas. Deseja salvar antes de duplicar ou duplicar apenas a última versão salva no catálogo?
          </DialogDescription>
        </DialogHeader>

        <DialogFooter class="flex-col-reverse sm:flex-row sm:flex-wrap sm:justify-end gap-2">
          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="cancelDuplicate">
            Cancelar
          </Button>

          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" :disabled="isSaving || isDuplicating" @click="duplicateSavedVersion">
            Duplicar versão salva
          </Button>

          <Button type="button" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm cursor-pointer" :disabled="isSaving || isDuplicating || isReadingPhotos" @click="handleSaveAndDuplicate">
            Salvar e duplicar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <!-- AI Product Content & Category Generator Dialog -->
    <ProductAiGeneratorDialog :open="aiDialogOpen" :product-name="form.name" :gallery-images="aiGalleryImages" :current-values="form" @update:open="aiDialogOpen = $event" @apply-field="handleApplyAiField" />
  </div>
</template>

<script setup lang="ts">
  import { computed, reactive, ref, watch } from 'vue';
  import { AlertCircle, ArrowLeft, Layers, Loader2, PackageSearch, RotateCcw, Tag } from '@lucide/vue';
  import { RouterLink, useRoute } from 'vue-router';
  import { PRODUCT_AI_FIELDS, type AiApplyFieldPayload, type AiFieldKey, type AiGeneratedFieldFlags } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Card, CardContent } from '@sagrada-familia/ui/card';
  import FolioCorners from '@/components/common/FolioCorners.vue';
  import PageHeader from '@/components/common/PageHeader.vue';
  import ProductAiGeneratorDialog from '@/components/products/editor/ProductAiGeneratorDialog.vue';
  import ProductCategoriesCard from '@/components/products/editor/ProductCategoriesCard.vue';
  import ProductFilterAttributesCard from '@/components/products/editor/ProductFilterAttributesCard.vue';
  import ProductGalleryCard from '@/components/products/editor/ProductGalleryCard.vue';
  import ProductIdentityCard from '@/components/products/editor/ProductIdentityCard.vue';
  import ProductPricingVariantsCard from '@/components/products/editor/ProductPricingVariantsCard.vue';
  import ProductSeoCard from '@/components/products/editor/ProductSeoCard.vue';
  import ProductStatusCard from '@/components/products/editor/ProductStatusCard.vue';
  import ProductTagsCard from '@/components/products/editor/ProductTagsCard.vue';
  import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
  import { type AiGalleryImageOption } from '@/composables/useProductAiGenerator';
  import { useProductEditor } from '@/composables/useProductEditor';
  import { getCoverImageUrl } from '@/lib/product-editor';

  const route = useRoute();

  const parsedRouteId = computed<{ id: number | null; isInvalid: boolean }>( () => {
    if ( route.name !== 'product-edit' ) {
      return { id: null, isInvalid: false };
    }

    const rawId = typeof route.params.id === 'string' ? route.params.id.trim() : '';
    const parsed = Number( rawId );
    if ( !rawId || !Number.isInteger( parsed ) || parsed <= 0 ) {
      return { id: null, isInvalid: true };
    }

    return { id: parsed, isInvalid: false };
  } );

  const currentProductId = computed<number | null>( () => parsedRouteId.value.id );
  const isInvalidProductId = computed<boolean>( () => parsedRouteId.value.isInvalid );

  const { availableCategories, availableTags, availableAttributes, isAiKeyMissing, form, isEditMode, isLoading, isSaving, isDuplicating, isReadingPhotos, imageUploadProgress, hasUnconfirmedSave, confirmDialog, acceptConfirmDialog, cancelConfirmDialog, loadError, notFound, loadedProduct, isSlugManual, slugAvailability, validationErrors, canSaveDraft, isDirty, effectiveStock, effectivePriceRangeCents, normalizedSlug, leaveDialogOpen, duplicateDialogOpen, reload, setPhotoReading, setSlugManual, regenerateSlug, syncVariantMatrix, setTrackStock, applyPriceToAllVariants, applyStockToAllVariants, setAllVariantsActive, moveAttributeFromFilterToVariant, saveCurrentStatus, requestDuplicate, cancelDuplicate, duplicateSavedVersion, saveAndDuplicate, cancelLeave, confirmLeaveWithoutSaving, saveAndLeave } = useProductEditor( currentProductId, isInvalidProductId );

  const coverImageUrl = computed<string>( () => {
    return getCoverImageUrl( { images: form.images } );
  } );

  const aiDialogOpen = ref<boolean>( false );
  // Value each field had right after an AI suggestion was applied; the badge stays while the field still matches it.
  const aiAppliedValues = reactive<Partial<Record<AiFieldKey, string>>>( {} );

  const currentAiFieldValues = computed<Record<AiFieldKey, string>>( () => ( {
    shortDescription: form.shortDescription,
    longDescriptionHtml: form.longDescriptionHtml,
    seoTitle: form.seoTitle,
    seoDescription: form.seoDescription,
    categories: JSON.stringify( form.categories )
  } ) );

  const aiGeneratedFields = computed( () => Object.fromEntries(
    PRODUCT_AI_FIELDS.map( ( key ) => [ key, aiAppliedValues[ key ] === currentAiFieldValues.value[ key ] ] )
  ) as AiGeneratedFieldFlags );

  const aiGalleryImages = computed<AiGalleryImageOption[]>( () => {
    return form.images
      .filter( ( image ) => image.variantKey === null )
      .map( ( image, index ) => ( {
        id: image.id,
        persistedId: image.persistedId,
        pendingUpload: image.pendingUpload,
        url: image.url,
        label: image.alt || image.fileSlug || 'Foto da galeria',
        isCover: index === 0
      } ) );
  } );

  const handleApplyAiField = ( payload: AiApplyFieldPayload ) => {
    switch ( payload.field ) {
      case 'shortDescription':
        form.shortDescription = payload.value;
        break;
      case 'longDescriptionHtml':
        form.longDescriptionHtml = payload.value;
        break;
      case 'seoTitle':
        form.seoTitle = payload.value;
        break;
      case 'seoDescription':
        form.seoDescription = payload.value;
        break;
      case 'categories':
        form.categories = payload.value;
        break;
    }

    aiAppliedValues[ payload.field ] = currentAiFieldValues.value[ payload.field ];
  };

  // Both editor routes reuse this view, so suggestions made for one product must not reach the next one.
  watch( currentProductId, () => {
    aiDialogOpen.value = false;
  } );

  watch( [ currentProductId, () => loadedProduct.value?.updatedAt ], () => {
    for ( const key of PRODUCT_AI_FIELDS ) {
      delete aiAppliedValues[ key ];
    }
  } );

  const variantAttributeId = computed<number | null>( () => {
    return form.hasVariants && form.variantAttribute ? form.variantAttribute.attributeId : null;
  } );

  const filterAttributeIds = computed<number[]>( () => {
    return form.filterAttributes.map( ( attr ) => attr.attributeId );
  } );

  const pageTitle = computed( () => {
    if ( notFound.value ) {
      return 'Produto não encontrado';
    }

    return form.name.trim() || ( isEditMode.value ? 'Editar Produto' : 'Novo Produto' );
  } );

  const pageSubtitle = computed( () => {
    if ( notFound.value ) {
      return 'Verifique o identificador do produto ou retorne à listagem do catálogo.';
    }

    if ( !isEditMode.value ) {
      return 'Novo produto iniciado em Rascunho. Preencha identidade, preços, categorias e variações.';
    }

    return undefined;
  } );

  const editIdentityBadgeLabel = computed<string>( () => {
    if ( form.hasVariants ) {
      return `Editando ${ form.variants.length } ${ form.variants.length === 1 ? 'variação' : 'variações' }`;
    }

    return `Editando ${ form.sku.trim() || 'produto simples' }`;
  } );

  const scrollToSection = ( sectionId: string ) => {
    const element = document.getElementById( sectionId );
    if ( element ) {
      element.scrollIntoView( { behavior: 'smooth', block: 'start' } );
    }
  };

  const handlePrimaryHeaderAction = async () => {
    const result = await saveCurrentStatus();
    if ( result.firstInvalidSectionId ) {
      scrollToSection( result.firstInvalidSectionId );
    }
  };

  const handleSaveAndDuplicate = async () => {
    const result = await saveAndDuplicate();
    if ( result.firstInvalidSectionId ) {
      scrollToSection( result.firstInvalidSectionId );
    }
  };

  const handleSaveAndLeave = async () => {
    const result = await saveAndLeave();
    if ( result.firstInvalidSectionId ) {
      scrollToSection( result.firstInvalidSectionId );
    }
  };

  const handleLeaveDialogOpenUpdate = ( open: boolean ) => {
    if ( !open && !isSaving.value && !isDuplicating.value ) {
      cancelLeave();
    }
  };

  const handleConfirmDialogOpenUpdate = ( open: boolean ) => {
    if ( !open ) {
      cancelConfirmDialog();
    }
  };

  const handleDuplicateDialogOpenUpdate = ( open: boolean ) => {
    if ( !open ) {
      cancelDuplicate();
    }
  };
</script>
