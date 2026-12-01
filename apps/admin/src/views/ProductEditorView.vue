<template>
  <div class="space-y-6">
    <PageHeader :eyebrow="isEditMode ? 'EDIÇÃO DE PRODUTO' : 'CADASTRO DE PRODUTO'" :title="pageTitle" :subtitle="pageSubtitle">
      <template v-if="isEditMode && !notFound" #subtitle>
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

    <!-- Not Found State -->
    <Card class="relative overflow-hidden bg-card/95 border-gold-light/35 shadow-warm-md py-0 gap-0" v-if="notFound">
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
      <div class="xl:col-span-8 space-y-6 min-w-0">
        <ProductIdentityCard :name="form.name" :slug="form.slug" :is-slug-manual="isSlugManual" :short-description="form.shortDescription" :long-description-html="form.longDescriptionHtml" :errors="validationErrors" @update:name="form.name = $event" @update:slug-manual="setSlugManual" @regenerate-slug="regenerateSlug" @update:short-description="form.shortDescription = $event" @update:long-description-html="form.longDescriptionHtml = $event" />

        <ProductGalleryCard :images="form.images" :product-name="form.name" :error="validationErrors.images" @update:images="form.images = $event" />

        <ProductPricingVariantsCard :has-variants="form.hasVariants" :product-name="form.name" :price-cents="form.priceCents" :compare-at-price-cents="form.compareAtPriceCents" :sku="form.sku" :is-sku-manual="isSkuManual" :stock="form.stock" :price-range="effectivePriceRangeCents" :effective-stock="effectiveStock" :variant-attributes="form.variantAttributes" :filter-attribute-ids="filterAttributeIds" :variants="form.variants" :images="form.images" :errors="validationErrors" @update:has-variants="form.hasVariants = $event" @update:price-cents="form.priceCents = $event" @update:compare-at-price-cents="form.compareAtPriceCents = $event" @update:sku-manual="setSkuManual" @regenerate-sku="regenerateSimpleSku" @update:stock="form.stock = $event" @update:variant-attributes="form.variantAttributes = $event" @update:variants="form.variants = $event" @update:images="form.images = $event" @move-attribute-from-filter="moveAttributeFromFilterToVariant" @sync-matrix="syncVariantMatrix" @apply-price-all="applyPriceToAllVariants" @apply-stock-all="applyStockToAllVariants" @set-all-active="setAllVariantsActive" />

        <ProductSeoCard :seo-title="form.seoTitle" :seo-description="form.seoDescription" :fallback-name="form.name" :fallback-short-description="form.shortDescription" :slug="normalizedSlug || form.slug" :cover-image-url="coverImageUrl" :price-range="effectivePriceRangeCents" :effective-stock="effectiveStock" @update:seo-title="form.seoTitle = $event" @update:seo-description="form.seoDescription = $event" />
      </div>

      <!-- Right Sidebar Column (4 cols) -->
      <aside class="xl:col-span-4 space-y-6 min-w-0">
        <ProductStatusCard :status="form.status" :saved-status="loadedProduct?.status" :is-edit-mode="isEditMode" :is-dirty="isDirty" :can-save-draft="canSaveDraft" :validation-errors="validationErrors" :created-at="loadedProduct?.createdAt" :updated-at="loadedProduct?.updatedAt" @update:status="form.status = $event" @save="handlePrimaryHeaderAction" @duplicate="duplicateCurrentForm" />

        <ProductCategoriesCard :categories="form.categories" :error="validationErrors.categories" @update:categories="form.categories = $event" />

        <ProductFilterAttributesCard :filter-attributes="form.filterAttributes" :variant-attribute-ids="variantAttributeIds" @update:filter-attributes="form.filterAttributes = $event" />

        <ProductTagsCard :tag-ids="form.tagIds" @update:tag-ids="form.tagIds = $event" />
      </aside>
    </div>

    <!-- Unsaved Changes Leave Confirmation Dialog -->
    <Dialog :open="leaveDialogOpen" @update:open="handleLeaveDialogOpenUpdate">
      <DialogContent class="sm:max-w-xl">
        <DialogHeader class="pr-8">
          <DialogTitle>Alterações não salvas</DialogTitle>
          <DialogDescription>
            Você editou o produto <strong class="font-semibold text-foreground">{{ form.name.trim() || 'este produto' }}</strong> e ainda não salvou as últimas alterações. Deseja salvar como rascunho antes de sair?
          </DialogDescription>
        </DialogHeader>

        <DialogFooter class="flex-col-reverse sm:flex-row sm:flex-wrap sm:justify-end gap-2">
          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="cancelLeave">
            Continuar editando
          </Button>

          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" v-if="canSaveDraft" @click="saveDraftAndLeave">
            Salvar rascunho e sair
          </Button>

          <Button type="button" variant="destructive" class="rounded-xl font-semibold shadow-warm-sm cursor-pointer" @click="confirmLeaveWithoutSaving">
            Sair sem salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { ArrowLeft, Layers, PackageSearch, Tag } from '@lucide/vue';
  import { RouterLink, useRoute } from 'vue-router';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Card, CardContent } from '@sagrada-familia/ui/card';
  import FolioCorners from '@/components/common/FolioCorners.vue';
  import PageHeader from '@/components/common/PageHeader.vue';
  import ProductCategoriesCard from '@/components/products/editor/ProductCategoriesCard.vue';
  import ProductFilterAttributesCard from '@/components/products/editor/ProductFilterAttributesCard.vue';
  import ProductGalleryCard from '@/components/products/editor/ProductGalleryCard.vue';
  import ProductIdentityCard from '@/components/products/editor/ProductIdentityCard.vue';
  import ProductPricingVariantsCard from '@/components/products/editor/ProductPricingVariantsCard.vue';
  import ProductSeoCard from '@/components/products/editor/ProductSeoCard.vue';
  import ProductStatusCard from '@/components/products/editor/ProductStatusCard.vue';
  import ProductTagsCard from '@/components/products/editor/ProductTagsCard.vue';
  import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
  import { useProductEditor } from '@/composables/useProductEditor';
  import { getCoverImageUrl } from '@/data/products';

  const route = useRoute();

  const currentProductId = computed<string | null>( () => {
    if ( route.name === 'product-edit' && typeof route.params.id === 'string' ) {
      return route.params.id;
    }

    return null;
  } );

  const { form, isEditMode, notFound, loadedProduct, isSlugManual, isSkuManual, validationErrors, canSaveDraft, isDirty, effectiveStock, effectivePriceRangeCents, normalizedSlug, leaveDialogOpen, setSlugManual, regenerateSlug, setSkuManual, regenerateSimpleSku, syncVariantMatrix, applyPriceToAllVariants, applyStockToAllVariants, setAllVariantsActive, moveAttributeFromFilterToVariant, saveCurrentStatus, duplicateCurrentForm, cancelLeave, confirmLeaveWithoutSaving, saveDraftAndLeave } = useProductEditor( currentProductId );

  const coverImageUrl = computed<string>( () => {
    return getCoverImageUrl( { images: form.images } );
  } );

  const variantAttributeIds = computed<string[]>( () => {
    return form.hasVariants ? form.variantAttributes.map( ( attr ) => attr.attributeId ) : [];
  } );

  const filterAttributeIds = computed<string[]>( () => {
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
      return 'Novo produto iniciado em Rascunho. Preencha identidade, galeria, preços, categorias e variações.';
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

  const handleLeaveDialogOpenUpdate = ( open: boolean ) => {
    if ( !open ) {
      cancelLeave();
    }
  };
</script>
