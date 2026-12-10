<template>
  <Sheet :open="open" @update:open="handleSheetOpenChange">
    <SheetContent side="right" class="w-[92vw] sm:max-w-xl lg:max-w-2xl p-0 gap-0 flex flex-col bg-card text-foreground">
      <template v-if="product">
        <SheetHeader class="border-b border-gold-light/25 bg-surface/45 px-6 py-4 pr-12 text-left shrink-0 space-y-0">
          <div class="flex items-center gap-4 min-w-0">
            <img class="aspect-square size-20 sm:size-24 rounded-xl border border-gold-light/40 bg-card object-cover shrink-0 shadow-warm-sm" v-if="product.coverImageUrl" :src="product.coverImageUrl" :alt="product.name" />
            <div class="aspect-square size-20 sm:size-24 rounded-xl border border-gold-light/40 bg-card flex items-center justify-center shrink-0 shadow-warm-sm text-muted-foreground/70" aria-hidden="true" v-else>
              <Package class="size-8" />
            </div>

            <div class="min-w-0 flex-1 space-y-1.5">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-dark">
                  Edição rápida
                </span>

                <Badge variant="outline" class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" :class="getProductStatusMeta( draftStatus ).badgeClass">
                  <span class="size-1.5 rounded-full" aria-hidden="true" :class="getProductStatusMeta( draftStatus ).dotClass" />
                  {{ getProductStatusMeta( draftStatus ).label }}
                </Badge>

                <Badge variant="outline" class="rounded-full border-gold-light bg-card px-2 py-0.5 text-[11px] font-semibold text-gold-dark tabular-nums" v-if="draftDiscountPercentage !== null">
                  <Tag class="size-3" aria-hidden="true" />
                  -{{ draftDiscountPercentage }}%
                </Badge>
              </div>

              <SheetTitle class="font-sans text-lg sm:text-xl font-semibold leading-snug text-foreground line-clamp-2">
                {{ draftName.trim() || product.name }}
              </SheetTitle>

              <SheetDescription class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                <span class="font-mono" v-if="!product.hasVariants">{{ draftSku.trim() || product.sku }}</span>
                <span v-else>{{ product.variantCount }} {{ product.variantCount === 1 ? 'variação' : 'variações' }} &bull; SKU por variação</span>
                <span aria-hidden="true" v-if="!product.hasVariants">&bull;</span>
                <span v-if="!product.hasVariants">Produto simples</span>
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form id="quick-edit-product-form" class="flex-1 overflow-y-auto px-6 py-5 space-y-5" @submit.prevent="handleSubmit">
          <!-- Status Selector -->
          <div class="space-y-2">
            <p class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Status de publicação
            </p>

            <div class="grid grid-cols-3 gap-2">
              <button type="button" class="inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" v-for="statusOption in statusOptions" :key="statusOption.value" :aria-pressed="draftStatus === statusOption.value" :class="draftStatus === statusOption.value ? 'border-primary bg-surface text-gold-dark shadow-warm-sm' : 'border-gold-light/45 bg-background text-muted-foreground hover:text-foreground hover:bg-surface/55'" @click="draftStatus = statusOption.value">
                <span class="size-1.5 rounded-full shrink-0" aria-hidden="true" :class="statusOption.dotClass" />
                <span>{{ statusOption.label }}</span>
              </button>
            </div>
          </div>

          <!-- Identification -->
          <div class="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div class="space-y-1.5" :class="product.hasVariants ? 'sm:col-span-12' : 'sm:col-span-8'">
              <Label for="quick-edit-name" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Nome do produto
              </Label>

              <Input id="quick-edit-name" type="text" class="h-10 rounded-xl border-gold-light/50 bg-background" placeholder="Ex.: Imagem Sagrada Família 30cm" :maxlength="PRODUCT_NAME_MAX_LENGTH" v-model="draftName" />
            </div>

            <div class="space-y-1.5 sm:col-span-4" v-if="!product.hasVariants">
              <Label for="quick-edit-sku" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                SKU
              </Label>

              <Input id="quick-edit-sku" type="text" class="h-10 rounded-xl border-gold-light/50 bg-background font-mono text-xs sm:text-sm" placeholder="SF-IMG-001" :class="skuError ? 'border-destructive focus-visible:ring-destructive/40' : ''" :maxlength="PRODUCT_SKU_MAX_LENGTH" v-model="draftSku" />

              <p class="text-[11px] font-medium text-destructive" v-if="skuError">
                {{ skuError }}
              </p>
            </div>
          </div>

          <!-- Category & Subcategory -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div class="space-y-1.5">
              <Label for="quick-edit-category" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Categoria principal
              </Label>

              <Select :model-value="draftCategoryValue" @update:model-value="handleCategoryChange">
                <SelectTrigger id="quick-edit-category" class="h-10 rounded-xl border-gold-light/50 bg-background">
                  <SelectValue placeholder="Selecione uma categoria" />
                </SelectTrigger>

                <SelectContent>
                  <SelectGroup>
                    <SelectItem v-for="category in categories" :key="category.id" :value="String( category.id )">
                      {{ category.name }}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div class="space-y-1.5">
              <Label for="quick-edit-subcategory" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Subcategoria principal
              </Label>

              <Select :disabled="availableSubCategories.length === 0" v-model="draftSubCategoryValue">
                <SelectTrigger id="quick-edit-subcategory" class="h-10 rounded-xl border-gold-light/50 bg-background">
                  <SelectValue :placeholder="availableSubCategories.length === 0 ? 'Sem subcategorias' : 'Opcional'" />
                </SelectTrigger>

                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="__none__">Nenhuma (categoria pai)</SelectItem>
                    <SelectItem v-for="sub in availableSubCategories" :key="sub.id" :value="String( sub.id )">
                      {{ sub.name }}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <!-- Pricing & Stock -->
          <div class="rounded-xl border border-gold-light/30 bg-surface/35 p-4 space-y-3.5">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="space-y-1.5">
                <Label for="quick-edit-price" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {{ product.hasVariants ? 'Preço inicial' : 'Preço de venda' }}
                </Label>

                <CurrencyCentsInput id="quick-edit-price" placeholder="189,90" :disabled="product.hasVariants" v-model="draftPriceCents" />
              </div>

              <div class="space-y-1.5">
                <Label for="quick-edit-original-price" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Preço antigo (De)
                </Label>

                <CurrencyCentsInput id="quick-edit-original-price" placeholder="Opcional" :clearable="true" :disabled="product.hasVariants" :invalid="originalPriceError" v-model="draftOriginalPriceCents" />
              </div>

              <div class="space-y-1.5">
                <Label for="quick-edit-stock" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {{ product.hasVariants ? 'Estoque total' : 'Estoque' }}
                </Label>

                <InputGroup class="h-10">
                  <InputGroupInput id="quick-edit-stock" type="number" min="0" step="1" inputmode="numeric" placeholder="Sem controle" class="tabular-nums" :disabled="product.hasVariants" v-model="draftStock" />

                  <InputGroupAddon align="inline-end" v-if="draftStock.trim().length > 0">
                    <InputGroupText>un.</InputGroupText>

                    <InputGroupButton aria-label="Remover controle de estoque" v-if="!product.hasVariants" @click="draftStock = ''">
                      <X class="size-3.5" aria-hidden="true" />
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </div>
            </div>

            <p class="text-xs text-muted-foreground" v-if="product.hasVariants">
              Para editar SKUs, preços individuais e estoque de cada variação, abra a <strong class="font-semibold text-foreground">Edição completa</strong>.
            </p>

            <p class="text-xs font-medium text-amber-800" v-if="originalPriceError">
              O preço antigo deve ser maior que o preço de venda para exibir promoção.
            </p>

            <div class="flex flex-wrap items-center justify-between gap-2 border-t border-gold-light/20 pt-2.5 text-xs">
              <span class="text-muted-foreground">
                Estimativa à vista no PIX (5%):
                <strong class="font-semibold text-gold-dark tabular-nums">{{ isPriceValid && draftPriceCents !== null ? formatCurrencyCents( getPixPriceCents( draftPriceCents ) ) : '—' }}</strong>
              </span>

              <Badge variant="outline" class="rounded-full px-2 py-0.5 text-[11px] font-medium" :class="liveStockMeta.badgeClass">
                <span class="size-1.5 rounded-full" aria-hidden="true" :class="liveStockMeta.dotClass" />
                {{ liveStockMeta.label }}
              </Badge>
            </div>
          </div>

          <!-- Read-only Catalog Metadata -->
          <dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 rounded-xl border border-gold-light/25 bg-background/70 px-4 py-3 text-xs">
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted-foreground shrink-0">Slug</dt>
              <dd class="font-mono text-foreground truncate">{{ product.slug }}</dd>
            </div>

            <div class="flex items-center justify-between gap-3" v-if="product.hasVariants">
              <dt class="text-muted-foreground shrink-0">Variações</dt>
              <dd class="font-medium text-foreground truncate">{{ variationSummaryLabel }}</dd>
            </div>

            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted-foreground shrink-0">Criado em</dt>
              <dd class="text-foreground tabular-nums">{{ formatDateTime( product.createdAt ) }}</dd>
            </div>

            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted-foreground shrink-0">Atualizado em</dt>
              <dd class="text-foreground tabular-nums">{{ formatDateTime( product.updatedAt ) }}</dd>
            </div>
          </dl>
        </form>

        <SheetFooter class="flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-gold-light/25 bg-surface/40 px-6 py-4 shrink-0">
          <div class="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" class="h-9 rounded-xl border-gold-light/50 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" :disabled="isSubmitting" @click="emit( 'duplicate', product )">
              <Copy class="size-3.5 text-gold-dark" aria-hidden="true" />
              <span>Duplicar</span>
            </Button>

            <Button variant="outline" size="sm" class="h-9 rounded-xl border-gold-light/50 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" :as-child="true">
              <RouterLink :to="{ name: 'product-edit', params: { id: String( product.id ) } }">
                <Pencil class="size-3.5 text-gold-dark" aria-hidden="true" />
                <span>Edição completa</span>
              </RouterLink>
            </Button>
          </div>

          <div class="flex items-center justify-end gap-2">
            <Button type="button" variant="outline" class="h-9 rounded-xl border-gold-light/50 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" :disabled="isSubmitting" @click="handleSheetOpenChange( false )">
              Cancelar
            </Button>

            <Button type="submit" form="quick-edit-product-form" class="h-9 rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm cursor-pointer" :disabled="!isDirty || !isValid || isSubmitting">
              {{ isSubmitting ? 'Salvando...' : 'Salvar alterações' }}
            </Button>
          </div>
        </SheetFooter>
      </template>
    </SheetContent>
  </Sheet>
</template>

<script setup lang="ts">
  import type { AcceptableValue } from 'reka-ui';
  import { computed, ref, watch } from 'vue';
  import { Copy, Package, Pencil, Tag, X } from '@lucide/vue';
  import { RouterLink } from 'vue-router';
  import { PRODUCT_NAME_MAX_LENGTH, PRODUCT_SKU_MAX_LENGTH, type CategoryDto, type ProductListItemDto, type ProductStatus, type QuickUpdateProductRequest } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Input } from '@sagrada-familia/ui/input';
  import { Label } from '@sagrada-familia/ui/label';
  import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@sagrada-familia/ui/select';
  import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@sagrada-familia/ui/sheet';
  import CurrencyCentsInput from '@/components/common/CurrencyCentsInput.vue';
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
  import { formatCurrencyCents, formatDateTime, getDiscountPercentageCents, getPixPriceCents, getPrimaryCategorySummary, getProductStatusMeta, getStockStatusMeta, PRODUCT_STATUS_META } from '@/lib/products';

  const NO_SUBCATEGORY_VALUE = '__none__';

  const props = defineProps<{
    open: boolean;
    product: ProductListItemDto | null;
    categories: CategoryDto[];
    isSubmitting?: boolean;
    skuError?: string | null;
  }>();

  const emit = defineEmits<{
    'update:open': [ value: boolean ];
    duplicate: [ product: ProductListItemDto ];
    save: [ productId: number, payload: QuickUpdateProductRequest ];
    clearSkuError: [];
  }>();

  const draftName = ref<string>( '' );
  const draftSku = ref<string>( '' );
  const draftCategoryValue = ref<string>( '' );
  const draftSubCategoryValue = ref<string>( NO_SUBCATEGORY_VALUE );
  const draftPriceCents = ref<number | null>( null );
  const draftOriginalPriceCents = ref<number | null>( null );
  const draftStock = ref<string>( '' );
  const draftStatus = ref<ProductStatus>( 'active' );

  const syncFormFromProduct = ( product: ProductListItemDto | null ) => {
    if ( !product ) {
      return;
    }

    const summary = getPrimaryCategorySummary( product );

    draftName.value = product.name;
    draftSku.value = product.sku ?? '';
    draftCategoryValue.value = summary.categoryId !== null ? String( summary.categoryId ) : '';
    draftSubCategoryValue.value = summary.subCategoryId !== null ? String( summary.subCategoryId ) : NO_SUBCATEGORY_VALUE;
    draftPriceCents.value = product.priceCents;
    draftOriginalPriceCents.value = product.compareAtPriceCents ?? null;
    draftStock.value = product.stock === null ? '' : String( product.stock );
    draftStatus.value = product.status;
  };

  watch( [ () => props.open, () => props.product?.id ], ( [ isOpen ] ) => {
    const currentProduct = props.product;
    if ( isOpen && currentProduct ) {
      syncFormFromProduct( currentProduct );
    }
  }, { immediate: true } );

  watch( draftSku, () => {
    if ( props.skuError ) {
      emit( 'clearSkuError' );
    }
  } );

  const statusOptions = [
    PRODUCT_STATUS_META.active,
    PRODUCT_STATUS_META.draft,
    PRODUCT_STATUS_META.archived
  ];

  const draftCategoryId = computed<number | null>( () => {
    const parsed = Number( draftCategoryValue.value );
    return Number.isInteger( parsed ) && parsed > 0 ? parsed : null;
  } );

  const draftSubCategoryId = computed<number | null>( () => {
    if ( !draftSubCategoryValue.value || draftSubCategoryValue.value === NO_SUBCATEGORY_VALUE ) {
      return null;
    }
    const parsed = Number( draftSubCategoryValue.value );
    return Number.isInteger( parsed ) && parsed > 0 ? parsed : null;
  } );

  const availableSubCategories = computed( () => {
    if ( draftCategoryId.value === null ) {
      return [];
    }
    return props.categories.find( ( cat ) => cat.id === draftCategoryId.value )?.subCategories ?? [];
  } );

  const handleCategoryChange = ( value: AcceptableValue ) => {
    if ( typeof value !== 'string' ) {
      return;
    }

    draftCategoryValue.value = value;
    const nextCategoryId = Number( value );
    const firstSub = props.categories.find( ( cat ) => cat.id === nextCategoryId )?.subCategories[ 0 ];
    draftSubCategoryValue.value = firstSub ? String( firstSub.id ) : NO_SUBCATEGORY_VALUE;
  };

  const parsedStock = computed<number | null>( () => {
    if ( draftStock.value.trim().length === 0 ) {
      return null;
    }

    return Number( draftStock.value );
  } );

  const isPriceValid = computed( () => {
    if ( props.product?.hasVariants ) {
      return true;
    }

    return draftPriceCents.value !== null && draftPriceCents.value > 0;
  } );

  const originalPriceError = computed( () => {
    if ( props.product?.hasVariants || draftOriginalPriceCents.value === null || draftPriceCents.value === null || draftPriceCents.value <= 0 ) {
      return false;
    }

    return draftOriginalPriceCents.value <= draftPriceCents.value;
  } );

  const isStockValid = computed( () => {
    if ( props.product?.hasVariants ) {
      return true;
    }

    return parsedStock.value === null || ( Number.isFinite( parsedStock.value ) && parsedStock.value >= 0 );
  } );

  const isValid = computed( () => {
    const skuValid = props.product?.hasVariants ? true : draftSku.value.trim().length > 0;

    return (
      draftName.value.trim().length > 0
      && skuValid
      && draftCategoryId.value !== null
      && isPriceValid.value
      && isStockValid.value
      && !originalPriceError.value
    );
  } );

  const draftDiscountPercentage = computed( () => {
    if ( !draftPriceCents.value || draftPriceCents.value <= 0 || draftOriginalPriceCents.value === null ) {
      return null;
    }

    return getDiscountPercentageCents( draftPriceCents.value, draftOriginalPriceCents.value );
  } );

  const liveStockMeta = computed( () => {
    if ( props.product?.hasVariants ) {
      return getStockStatusMeta( props.product.stock );
    }

    if ( parsedStock.value === null ) {
      return getStockStatusMeta( null );
    }

    const stockValue = isStockValid.value ? Math.round( parsedStock.value ) : 0;
    return getStockStatusMeta( stockValue );
  } );

  const variationSummaryLabel = computed( () => {
    const product = props.product;
    if ( !product || !product.hasVariants ) {
      return '';
    }

    return product.variants.map( ( variant ) => variant.optionSummary ).join( ', ' );
  } );

  const isDirty = computed( () => {
    const product = props.product;
    if ( !product ) {
      return false;
    }

    const primarySummary = getPrimaryCategorySummary( product );
    const skuChanged = !product.hasVariants && draftSku.value.trim() !== ( product.sku ?? '' );
    const priceChanged = !product.hasVariants && (
      draftPriceCents.value !== product.priceCents
      || draftOriginalPriceCents.value !== ( product.compareAtPriceCents ?? null )
    );
    const nextStock = parsedStock.value === null ? null : Math.round( parsedStock.value );
    const stockChanged = !product.hasVariants && nextStock !== product.stock;

    return (
      draftName.value.trim() !== product.name
      || skuChanged
      || draftCategoryId.value !== primarySummary.categoryId
      || draftSubCategoryId.value !== primarySummary.subCategoryId
      || priceChanged
      || stockChanged
      || draftStatus.value !== product.status
    );
  } );

  const handleSheetOpenChange = ( open: boolean ) => {
    if ( !open && props.isSubmitting ) {
      return;
    }
    emit( 'update:open', open );
  };

  const handleSubmit = () => {
    if ( !props.product || !isValid.value || !isDirty.value || draftCategoryId.value === null || props.isSubmitting ) {
      return;
    }

    emit( 'save', props.product.id, {
      name: draftName.value.trim(),
      ...( props.product.hasVariants ? {} : {
        sku: draftSku.value.trim(),
        priceCents: draftPriceCents.value ?? 0,
        compareAtPriceCents: draftOriginalPriceCents.value ?? null,
        stock: parsedStock.value === null ? null : Math.round( parsedStock.value )
      } ),
      categoryId: draftCategoryId.value,
      subCategoryId: availableSubCategories.value.length > 0 ? draftSubCategoryId.value : null,
      status: draftStatus.value
    } );
  };
</script>
