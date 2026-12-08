<template>
  <Dialog :open="open" @update:open="handleOpenUpdate">
    <DialogContent class="sm:max-w-lg" v-if="impact">
      <DialogHeader class="pr-8">
        <DialogTitle>
          {{ dialogTitle }}
        </DialogTitle>

        <DialogDescription>
          {{ dialogSubtitle }}
        </DialogDescription>
      </DialogHeader>

      <div class="space-y-4 min-w-0">
        <!-- Items Summary -->
        <div class="rounded-xl border border-gold-light/35 bg-surface/45 p-3.5 space-y-2 text-xs">
          <div class="flex items-center justify-between gap-2">
            <p class="font-semibold uppercase tracking-[0.12em] text-muted-foreground text-[11px]">
              Itens selecionados para exclusão
            </p>

            <span class="text-[11px] font-medium text-muted-foreground tabular-nums" v-if="totalSelectedItems > 1">
              {{ formatProductCount( totalLinkedProductsCount ) }} no total
            </span>
          </div>

          <ul class="space-y-1 text-foreground">
            <li class="flex items-center justify-between gap-2" v-for="category in impact.deletedCategories" :key="category.id">
              <span class="font-semibold truncate">{{ category.name }}</span>
              <span class="text-muted-foreground shrink-0 tabular-nums">
                {{ formatCategoryMeta( category.subCategories.length, getCategoryProductCount( category.slug ) ) }}
              </span>
            </li>

            <li class="flex items-center justify-between gap-2" v-for="entry in impact.standaloneDeletedSubCategories" :key="entry.sub.id">
              <span class="truncate">
                <span class="text-muted-foreground">{{ entry.parent.name }} &rsaquo; </span>
                <strong class="font-semibold">{{ entry.sub.name }}</strong>
              </span>
              <span class="text-muted-foreground shrink-0 tabular-nums">
                Subcategoria &bull; {{ formatProductCount( getSubCategoryProductCount( entry.parent.slug, entry.sub.slug ) ) }}
              </span>
            </li>
          </ul>
        </div>

        <!-- Exclusive Products Warning -->
        <div class="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 flex items-start gap-2.5 text-xs text-destructive" v-if="impact.exclusiveProducts.length > 0">
          <AlertTriangle class="size-4 shrink-0 mt-0.5" aria-hidden="true" />

          <div class="space-y-1 min-w-0">
            <p class="font-semibold">
              <span class="tabular-nums">{{ impact.exclusiveProducts.length }}</span>
              {{ impact.exclusiveProducts.length === 1 ? 'produto possui esta categoria como única vinculada' : 'produtos possuem estas categorias como únicas vinculadas' }}
            </p>

            <p class="leading-relaxed">
              {{ impact.exclusiveProducts.length === 1 ? 'Este produto também será excluído permanentemente ao confirmar.' : 'Esses produtos também serão excluídos permanentemente ao confirmar.' }}
            </p>

            <ul class="pt-1 space-y-0.5 text-[11px] opacity-90">
              <li class="truncate" v-for="prod in previewExclusiveProducts" :key="prod.id">
                &bull; {{ prod.name }}
              </li>
              <li class="font-medium" v-if="impact.exclusiveProducts.length > 3">
                + {{ impact.exclusiveProducts.length - 3 }} outros produtos
              </li>
            </ul>
          </div>
        </div>

        <!-- Multi-Category Living Products Notice -->
        <div class="rounded-xl border border-gold-light/35 bg-surface/40 p-3 flex items-start gap-2.5 text-xs text-muted-foreground" v-if="impact.multiCategoryProducts.length > 0">
          <Info class="size-4 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
          <p class="leading-relaxed">
            <strong class="font-semibold text-foreground tabular-nums">{{ impact.multiCategoryProducts.length }}</strong>
            {{ impact.multiCategoryProducts.length === 1 ? 'produto também está vinculado a outras categorias ativas e permanecerá' : 'produtos também estão vinculados a outras categorias ativas e permanecerão' }} automaticamente nelas.
          </p>
        </div>

        <!-- Subcategory-Only Affected Products Notice -->
        <div class="rounded-xl border border-gold-light/35 bg-surface/40 p-3 flex items-start gap-2.5 text-xs text-muted-foreground" v-if="impact.subcategoryOnlyAffectedProducts.length > 0">
          <Info class="size-4 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
          <p class="leading-relaxed">
            <strong class="font-semibold text-foreground tabular-nums">{{ impact.subcategoryOnlyAffectedProducts.length }}</strong>
            {{ impact.subcategoryOnlyAffectedProducts.length === 1 ? 'produto vinculado apenas à subcategoria removida continuará' : 'produtos vinculados apenas à subcategoria removida continuarão' }} na categoria principal correspondente.
          </p>
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" class="rounded-xl border-gold-light/50 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="closeDialog">
          Cancelar
        </Button>

        <Button type="button" variant="destructive" class="rounded-xl font-semibold shadow-warm-sm cursor-pointer" @click="handleConfirm">
          Excluir
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { AlertTriangle, Info } from '@lucide/vue';
  import { Button } from '@sagrada-familia/ui/button';
  import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
  import type { CategoryDeletionImpact } from '@/composables/useCatalogStore';

  const props = defineProps<{
    open: boolean;
    impact: CategoryDeletionImpact | null;
    getCategoryProductCount: ( categorySlug: string ) => number;
    getSubCategoryProductCount: ( categorySlug: string, subCategorySlug: string ) => number;
  }>();

  const emit = defineEmits<{
    'update:open': [ value: boolean ];
    confirm: [];
  }>();

  const totalSelectedItems = computed<number>( () => {
    if ( !props.impact ) {
      return 0;
    }

    return props.impact.deletedCategories.length + props.impact.standaloneDeletedSubCategories.length;
  } );

  const totalLinkedProductsCount = computed<number>( () => {
    if ( !props.impact ) {
      return 0;
    }

    return (
      props.impact.exclusiveProducts.length
      + props.impact.multiCategoryProducts.length
      + props.impact.subcategoryOnlyAffectedProducts.length
    );
  } );

  const formatProductCount = ( count: number ): string => {
    return `${ count } ${ count === 1 ? 'produto' : 'produtos' }`;
  };

  const formatCategoryMeta = ( subCategoriesCount: number, productsCount: number ): string => {
    const productLabel = formatProductCount( productsCount );
    if ( subCategoriesCount === 0 ) {
      return productLabel;
    }

    const subLabel = `${ subCategoriesCount } ${ subCategoriesCount === 1 ? 'subcategoria' : 'subcategorias' }`;
    return `${ subLabel } • ${ productLabel }`;
  };

  const previewExclusiveProducts = computed( () => {
    return props.impact?.exclusiveProducts.slice( 0, 3 ) ?? [];
  } );

  const dialogTitle = computed<string>( () => {
    if ( !props.impact ) {
      return 'Excluir categorias';
    }

    const totalTop = props.impact.deletedCategories.length;
    const totalStandaloneSub = props.impact.standaloneDeletedSubCategories.length;

    if ( totalTop === 1 && totalStandaloneSub === 0 ) {
      return `Excluir "${ props.impact.deletedCategories[ 0 ]?.name }"?`;
    }

    if ( totalTop === 0 && totalStandaloneSub === 1 ) {
      return `Excluir subcategoria "${ props.impact.standaloneDeletedSubCategories[ 0 ]?.sub.name }"?`;
    }

    const totalItems = totalTop + totalStandaloneSub;
    return `Excluir ${ totalItems } ${ totalItems === 1 ? 'item selecionado' : 'itens selecionados' }?`;
  } );

  const dialogSubtitle = computed<string>( () => {
    if ( !props.impact ) {
      return '';
    }

    if ( props.impact.cascadedSubCategoriesCount > 0 ) {
      return `Esta ação é permanente e também removerá ${ props.impact.cascadedSubCategoriesCount } ${ props.impact.cascadedSubCategoriesCount === 1 ? 'subcategoria vinculada' : 'subcategorias vinculadas' }.`;
    }

    return 'Esta ação é permanente e não poderá ser desfeita.';
  } );

  const handleOpenUpdate = ( nextOpen: boolean ) => {
    if ( !nextOpen ) {
      emit( 'update:open', false );
    }
  };

  const closeDialog = () => {
    emit( 'update:open', false );
  };

  const handleConfirm = () => {
    if ( !props.impact ) {
      return;
    }

    emit( 'confirm' );
  };
</script>
