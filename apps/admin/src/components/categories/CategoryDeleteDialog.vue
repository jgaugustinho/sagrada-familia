<template>
  <Dialog :open="open" @update:open="handleOpenUpdate">
    <DialogContent class="sm:max-w-lg" v-if="isLoading">
      <DialogHeader class="pr-8">
        <DialogTitle>
          Verificando impacto da exclusão...
        </DialogTitle>

        <DialogDescription>
          Aguarde enquanto conferimos os produtos vinculados a esta seleção.
        </DialogDescription>
      </DialogHeader>
    </DialogContent>

    <DialogContent class="sm:max-w-lg" v-else-if="impact">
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
                {{ formatCategoryMeta( category.subCategories.length, category.productCount ) }}
              </span>
            </li>

            <li class="flex items-center justify-between gap-2" v-for="entry in impact.standaloneDeletedSubCategories" :key="entry.sub.id">
              <span class="truncate">
                <span class="text-muted-foreground">{{ entry.parent.name }} &rsaquo; </span>
                <strong class="font-semibold">{{ entry.sub.name }}</strong>
              </span>
              <span class="text-muted-foreground shrink-0 tabular-nums">
                Subcategoria &bull; {{ formatProductCount( entry.sub.productCount ) }}
              </span>
            </li>
          </ul>
        </div>

        <!-- Exclusive Products Warning -->
        <div class="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 flex items-start gap-2.5 text-xs text-destructive" v-if="impact.impact.exclusiveProductsCount > 0">
          <AlertTriangle class="size-4 shrink-0 mt-0.5" aria-hidden="true" />

          <div class="space-y-1 min-w-0">
            <p class="font-semibold">
              <span class="tabular-nums">{{ impact.impact.exclusiveProductsCount }}</span>
              {{ impact.impact.exclusiveProductsCount === 1 ? 'produto possui esta categoria como única vinculada' : 'produtos possuem estas categorias como únicas vinculadas' }}
            </p>

            <p class="leading-relaxed">
              {{ impact.impact.exclusiveProductsCount === 1 ? 'Este produto também será excluído permanentemente ao confirmar.' : 'Esses produtos também serão excluídos permanentemente ao confirmar.' }}
            </p>

            <ul class="pt-1 space-y-0.5 text-[11px] opacity-90">
              <li class="truncate" v-for="prod in impact.impact.exclusiveProductsPreview" :key="prod.id">
                &bull; {{ prod.name }}
              </li>
              <li class="font-medium" v-if="impact.impact.exclusiveProductsCount > 3">
                + {{ impact.impact.exclusiveProductsCount - 3 }} outros produtos
              </li>
            </ul>
          </div>
        </div>

        <!-- Multi-Category Living Products Notice -->
        <div class="rounded-xl border border-gold-light/35 bg-surface/40 p-3 flex items-start gap-2.5 text-xs text-muted-foreground" v-if="impact.impact.multiCategoryProductsCount > 0">
          <Info class="size-4 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
          <p class="leading-relaxed">
            <strong class="font-semibold text-foreground tabular-nums">{{ impact.impact.multiCategoryProductsCount }}</strong>
            {{ impact.impact.multiCategoryProductsCount === 1 ? 'produto também está vinculado a outras categorias ativas e permanecerá' : 'produtos também estão vinculados a outras categorias ativas e permanecerão' }} automaticamente nelas.
          </p>
        </div>

        <!-- Subcategory-Only Affected Products Notice -->
        <div class="rounded-xl border border-gold-light/35 bg-surface/40 p-3 flex items-start gap-2.5 text-xs text-muted-foreground" v-if="impact.impact.subcategoryOnlyAffectedProductsCount > 0">
          <Info class="size-4 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
          <p class="leading-relaxed">
            <strong class="font-semibold text-foreground tabular-nums">{{ impact.impact.subcategoryOnlyAffectedProductsCount }}</strong>
            {{ impact.impact.subcategoryOnlyAffectedProductsCount === 1 ? 'produto vinculado apenas à subcategoria removida continuará' : 'produtos vinculados apenas à subcategoria removida continuarão' }} na categoria principal correspondente.
          </p>
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" class="rounded-xl border-gold-light/50 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" :disabled="isDeleting" @click="closeDialog">
          Cancelar
        </Button>

        <Button type="button" variant="destructive" class="rounded-xl font-semibold shadow-warm-sm cursor-pointer" :disabled="isDeleting" @click="handleConfirm">
          {{ isDeleting ? 'Excluindo...' : 'Excluir' }}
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
  import type { CategoryDeleteDialogImpact } from '@/composables/useCategoriesPage';

  const props = defineProps<{
    open: boolean;
    impact: CategoryDeleteDialogImpact | null;
    isLoading?: boolean;
    isDeleting?: boolean;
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
      props.impact.impact.exclusiveProductsCount
      + props.impact.impact.multiCategoryProductsCount
      + props.impact.impact.subcategoryOnlyAffectedProductsCount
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

    const cascaded = props.impact.impact.cascadedSubCategoriesCount;
    if ( cascaded > 0 ) {
      return `Esta ação é permanente e também removerá ${ cascaded } ${ cascaded === 1 ? 'subcategoria vinculada' : 'subcategorias vinculadas' }.`;
    }

    return 'Esta ação é permanente e não poderá ser desfeita.';
  } );

  const handleOpenUpdate = ( nextOpen: boolean ) => {
    if ( !nextOpen && !props.isDeleting ) {
      emit( 'update:open', false );
    }
  };

  const closeDialog = () => {
    if ( !props.isDeleting ) {
      emit( 'update:open', false );
    }
  };

  const handleConfirm = () => {
    if ( !props.impact ) {
      return;
    }

    emit( 'confirm' );
  };
</script>
