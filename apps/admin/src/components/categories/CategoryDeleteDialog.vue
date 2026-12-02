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
          <p class="font-semibold uppercase tracking-[0.12em] text-muted-foreground text-[11px]">
            Itens selecionados para exclusão
          </p>

          <ul class="space-y-1 text-foreground">
            <li class="flex items-center justify-between gap-2" v-for="category in impact.deletedCategories" :key="category.id">
              <span class="font-semibold truncate">{{ category.name }}</span>
              <span class="text-muted-foreground shrink-0" v-if="category.subCategories.length > 0">
                + {{ category.subCategories.length }} {{ category.subCategories.length === 1 ? 'subcategoria' : 'subcategorias' }}
              </span>
            </li>

            <li class="flex items-center justify-between gap-2" v-for="entry in impact.standaloneDeletedSubCategories" :key="entry.sub.id">
              <span class="truncate">
                <span class="text-muted-foreground">{{ entry.parent.name }} &rsaquo;</span>
                <strong class="font-semibold">{{ entry.sub.name }}</strong>
              </span>
              <span class="text-muted-foreground shrink-0">Subcategoria</span>
            </li>
          </ul>
        </div>

        <!-- Cannot Reassign Guard (all categories selected while exclusive products exist) -->
        <div class="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 flex items-start gap-2.5 text-xs text-destructive" v-if="impact.cannotReassign">
          <AlertTriangle class="size-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div class="space-y-1">
            <p class="font-semibold">
              Não é possível excluir todas as categorias restantes
            </p>
            <p class="leading-relaxed">
              Existem <strong class="tabular-nums">{{ impact.exclusiveProducts.length }}</strong> produtos vinculados exclusivamente a estas categorias. Mantenha pelo menos uma categoria ativa para recebê-los antes de excluir.
            </p>
          </div>
        </div>

        <!-- Exclusive Products Reassignment Selector -->
        <div class="rounded-xl border border-amber-600/35 bg-amber-500/10 p-4 space-y-3" v-else-if="impact.requiresReassignment">
          <div class="flex items-start gap-2.5 text-xs text-amber-950">
            <AlertTriangle class="size-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />

            <div class="space-y-1 min-w-0">
              <p class="font-semibold">
                <span class="tabular-nums">{{ impact.exclusiveProducts.length }}</span>
                {{ impact.exclusiveProducts.length === 1 ? 'produto pertence exclusivamente a esta seleção' : 'produtos pertencem exclusivamente a esta seleção' }}
              </p>

              <p class="text-amber-900/90 leading-relaxed">
                Escolha a nova categoria que receberá todos esses produtos antes de concluir a exclusão:
              </p>

              <ul class="pt-1 space-y-0.5 text-[11px] text-amber-900/85">
                <li class="truncate" v-for="prod in previewExclusiveProducts" :key="prod.id">
                  &bull; {{ prod.name }}
                </li>
                <li class="font-medium" v-if="impact.exclusiveProducts.length > 3">
                  + {{ impact.exclusiveProducts.length - 3 }} outros produtos
                </li>
              </ul>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div class="space-y-1.5">
              <Label for="delete-reassign-category" class="text-xs font-semibold uppercase tracking-[0.12em] text-amber-950">
                Nova categoria <span class="text-destructive">*</span>
              </Label>

              <Select v-model="destinationCategorySlug">
                <SelectTrigger id="delete-reassign-category" class="h-10 rounded-xl border-amber-700/30 bg-background">
                  <SelectValue placeholder="Selecione uma categoria" />
                </SelectTrigger>

                <SelectContent>
                  <SelectGroup>
                    <SelectItem v-for="category in impact.remainingCategories" :key="category.id" :value="category.slug">
                      {{ category.name }}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div class="space-y-1.5">
              <Label for="delete-reassign-subcategory" class="text-xs font-semibold uppercase tracking-[0.12em] text-amber-950">
                Subcategoria (opcional)
              </Label>

              <Select :disabled="availableDestinationSubCategories.length === 0" v-model="destinationSubCategorySlug">
                <SelectTrigger id="delete-reassign-subcategory" class="h-10 rounded-xl border-amber-700/30 bg-background">
                  <SelectValue placeholder="Apenas categoria principal" />
                </SelectTrigger>

                <SelectContent>
                  <SelectGroup>
                    <SelectItem :value="NONE_SUB_VALUE">
                      Apenas categoria principal
                    </SelectItem>

                    <SelectItem v-for="sub in availableDestinationSubCategories" :key="sub.id" :value="sub.slug">
                      {{ sub.name }}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <!-- Multi-Category Living Products Notice -->
        <div class="rounded-xl border border-gold-light/35 bg-surface/40 p-3 flex items-start gap-2.5 text-xs text-muted-foreground" v-if="impact.multiCategoryProducts.length > 0">
          <Info class="size-4 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
          <p class="leading-relaxed">
            <strong class="font-semibold text-foreground tabular-nums">{{ impact.multiCategoryProducts.length }}</strong>
            {{ impact.multiCategoryProducts.length === 1 ? 'produto também está vinculado' : 'produtos também estão vinculados' }} a outras categorias ativas e permanecerá automaticamente nelas (sem necessidade de reatribuição).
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

        <Button type="button" variant="destructive" class="rounded-xl font-semibold shadow-warm-sm cursor-pointer" :disabled="!canConfirm" @click="handleConfirm">
          {{ confirmLabel }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { AlertTriangle, Info } from '@lucide/vue';
  import { Button } from '@sagrada-familia/ui/button';
  import { Label } from '@sagrada-familia/ui/label';
  import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@sagrada-familia/ui/select';
  import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
  import type { CategoryDeletionImpact, CategoryReassignmentTarget } from '@/composables/useCatalogStore';
  import type { AdminSubCategory } from '@/data/categories';

  const NONE_SUB_VALUE = '__none__';

  const props = defineProps<{
    open: boolean;
    impact: CategoryDeletionImpact | null;
  }>();

  const emit = defineEmits<{
    'update:open': [ value: boolean ];
    confirm: [ reassignment?: CategoryReassignmentTarget ];
  }>();

  const destinationCategorySlug = ref<string>( '' );
  const destinationSubCategorySlug = ref<string>( NONE_SUB_VALUE );

  watch(
    [ () => props.open, () => props.impact ],
    ( [ isOpen, nextImpact ] ) => {
      if ( isOpen && nextImpact ) {
        destinationCategorySlug.value = nextImpact.remainingCategories[ 0 ]?.slug ?? '';
        destinationSubCategorySlug.value = NONE_SUB_VALUE;
      }
    },
    { immediate: true }
  );

  watch( destinationCategorySlug, () => {
    destinationSubCategorySlug.value = NONE_SUB_VALUE;
  } );

  const previewExclusiveProducts = computed( () => {
    return props.impact?.exclusiveProducts.slice( 0, 3 ) ?? [];
  } );

  const availableDestinationSubCategories = computed<AdminSubCategory[]>( () => {
    if ( !props.impact || !destinationCategorySlug.value ) {
      return [];
    }

    const destinationCategory = props.impact.remainingCategories.find(
      ( category ) => category.slug === destinationCategorySlug.value
    );
    if ( !destinationCategory ) {
      return [];
    }

    const deletedSubIds = new Set( props.impact.standaloneDeletedSubCategories.map( ( entry ) => entry.sub.id ) );
    return destinationCategory.subCategories.filter( ( sub ) => !deletedSubIds.has( sub.id ) );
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

  const canConfirm = computed<boolean>( () => {
    if ( !props.impact || props.impact.cannotReassign ) {
      return false;
    }

    if ( props.impact.requiresReassignment ) {
      return destinationCategorySlug.value.length > 0;
    }

    return true;
  } );

  const confirmLabel = computed<string>( () => {
    if ( props.impact?.requiresReassignment ) {
      return 'Mover produtos e excluir';
    }

    return 'Excluir';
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
    if ( !canConfirm.value || !props.impact ) {
      return;
    }

    if ( !props.impact.requiresReassignment ) {
      emit( 'confirm', undefined );
      return;
    }

    emit( 'confirm', {
      categorySlug: destinationCategorySlug.value,
      subCategorySlug: destinationSubCategorySlug.value !== NONE_SUB_VALUE ? destinationSubCategorySlug.value : undefined
    } );
  };
</script>
