<template>
  <Card id="section-categories" class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
    <CardHeader class="flex flex-row items-center justify-between gap-3 border-b border-gold-light/25 bg-dark text-background px-5 py-3.5">
      <div class="flex items-center gap-3 min-w-0">
        <span class="size-8 rounded-xl bg-gold-bright/15 border border-gold-bright/35 text-gold-bright flex items-center justify-center shrink-0" aria-hidden="true">
          <FolderTree class="size-4" />
        </span>

        <CardTitle class="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-snug text-background truncate">
          Categorias &amp; Subcategorias
        </CardTitle>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <AiGeneratedBadge :on-dark-header="true" v-if="isAiGenerated" />

        <button type="button" class="text-xs font-semibold text-gold-bright hover:text-background transition-colors cursor-pointer" v-if="categories.length > 0" @click="clearAllCategories">
          Limpar
        </button>

        <Badge variant="outline" class="rounded-full border-gold-bright/35 bg-background/10 px-2.5 py-0.5 text-[11px] font-semibold text-background tabular-nums">
          {{ categories.length }}
        </Badge>
      </div>
    </CardHeader>

    <CardContent class="p-5 space-y-4">
      <!-- Selected Primary Category Indicator -->
      <div class="flex items-center justify-between gap-2 rounded-xl border border-primary/35 bg-primary/10 px-3 py-2 text-xs" v-if="primaryDisplayLabel">
        <span class="inline-flex items-center gap-1.5 min-w-0">
          <Star class="size-3.5 fill-primary text-primary shrink-0" aria-hidden="true" />
          <span class="text-muted-foreground shrink-0">Principal:</span>
          <strong class="font-semibold text-gold-dark truncate">{{ primaryDisplayLabel }}</strong>
        </span>
      </div>

      <p class="text-[11px] text-muted-foreground leading-relaxed">
        Marque com <strong class="font-semibold text-gold-dark">★ Principal</strong> diretamente na árvore abaixo. Categorias com subcategorias selecionadas exigem a escolha de uma subcategoria como principal.
      </p>

      <!-- Validation Error -->
      <p class="text-xs font-medium text-destructive" v-if="error">
        {{ error }}
      </p>

      <!-- Search Filter -->
      <InputGroup class="h-9">
        <InputGroupAddon align="inline-start">
          <Search class="size-3.5" aria-hidden="true" />
        </InputGroupAddon>

        <InputGroupInput type="search" aria-label="Filtrar categorias e subcategorias" placeholder="Filtrar categorias..." class="text-xs" v-model="searchQuery" />

        <InputGroupAddon align="inline-end" v-if="searchQuery.trim().length > 0">
          <InputGroupButton aria-label="Limpar busca de categorias" @click="searchQuery = ''">
            <X class="size-3.5" aria-hidden="true" />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>

      <!-- Hierarchical Tree -->
      <ul class="space-y-1 max-h-72 overflow-y-auto pr-1" aria-label="Árvore de categorias">
        <li v-for="category in visibleCategories" :key="category.id">
          <div class="flex items-center justify-between gap-1.5 rounded-xl px-2 py-1.5 transition-colors" :class="isCategorySelected( category.id ) ? 'bg-surface/65' : 'hover:bg-surface/45'">
            <label class="flex flex-1 items-center gap-2.5 min-w-0 cursor-pointer" :for="`form-cat-${ category.id }`">
              <Checkbox class="cursor-pointer" :id="`form-cat-${ category.id }`" :model-value="isCategorySelected( category.id )" @update:model-value="toggleCategory( category.id )" />

              <span class="truncate text-xs sm:text-sm" :class="isCategorySelected( category.id ) ? 'font-semibold text-foreground' : 'text-foreground/85'">
                {{ category.name }}
              </span>
            </label>

            <div class="flex items-center gap-1 shrink-0">
              <!-- Parent can only be marked as primary when it has NO selected subcategories -->
              <button type="button" class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer" v-if="isCategorySelected( category.id ) && getSelectedSubCount( category.id ) === 0" :aria-pressed="isPrimaryParentCategory( category.id )" :class="isPrimaryParentCategory( category.id ) ? 'border-primary bg-primary/15 text-gold-dark' : 'border-gold-light/50 bg-background text-muted-foreground hover:text-gold-dark hover:border-primary/60'" @click="setPrimaryParentCategory( category.id )">
                <Star class="size-2.5" aria-hidden="true" :class="isPrimaryParentCategory( category.id ) ? 'fill-primary text-primary' : ''" />
                <span>{{ isPrimaryParentCategory( category.id ) ? 'Principal' : 'Tornar principal' }}</span>
              </button>

              <button type="button" class="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-surface hover:text-gold-dark transition-colors cursor-pointer" v-if="category.subCategories.length > 0" :aria-expanded="isCategoryExpanded( category.id )" :aria-label="`Alternar subcategorias de ${ category.name }`" @click="toggleExpand( category.id )">
                <span class="rounded-full bg-primary/15 px-1.5 py-0 text-[10px] font-semibold text-gold-dark tabular-nums" v-if="getSelectedSubCount( category.id ) > 0">{{ getSelectedSubCount( category.id ) }}</span>
                <span class="tabular-nums" v-else>{{ category.subCategories.length }}</span>
                <ChevronRight class="size-3.5 transition-transform duration-150 motion-reduce:transition-none" aria-hidden="true" :class="isCategoryExpanded( category.id ) ? 'rotate-90 text-gold-dark' : ''" />
              </button>
            </div>
          </div>

          <ul class="ml-3 pl-3 mt-0.5 mb-1.5 border-l border-gold-light/35 space-y-0.5" v-if="isCategoryExpanded( category.id )">
            <li v-for="sub in getFilteredSubCategories( category )" :key="sub.id">
              <div class="flex items-center justify-between gap-1.5 rounded-lg px-2 py-1 hover:bg-surface/60 transition-colors">
                <label class="flex flex-1 items-center gap-2 min-w-0 text-xs cursor-pointer" :for="`form-sub-${ category.id }-${ sub.id }`">
                  <Checkbox class="cursor-pointer" :id="`form-sub-${ category.id }-${ sub.id }`" :model-value="isSubCategorySelected( category.id, sub.id )" @update:model-value="toggleSubCategory( category.id, sub.id )" />

                  <span class="truncate" :class="isSubCategorySelected( category.id, sub.id ) ? 'font-semibold text-gold-dark' : 'text-muted-foreground'">
                    {{ sub.name }}
                  </span>
                </label>

                <button type="button" class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors shrink-0 cursor-pointer" v-if="isSubCategorySelected( category.id, sub.id )" :aria-pressed="isPrimarySubCategory( category.id, sub.id )" :class="isPrimarySubCategory( category.id, sub.id ) ? 'border-primary bg-primary/15 text-gold-dark' : 'border-gold-light/50 bg-background text-muted-foreground hover:text-gold-dark hover:border-primary/60'" @click="setPrimarySubCategory( category.id, sub.id )">
                  <Star class="size-2.5" aria-hidden="true" :class="isPrimarySubCategory( category.id, sub.id ) ? 'fill-primary text-primary' : ''" />
                  <span>{{ isPrimarySubCategory( category.id, sub.id ) ? 'Principal' : 'Tornar principal' }}</span>
                </button>
              </div>
            </li>
          </ul>
        </li>
      </ul>

      <p class="text-xs text-muted-foreground text-center py-2" v-if="visibleCategories.length === 0">
        Nenhuma categoria encontrada para "{{ searchQuery }}".
      </p>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { ChevronRight, FolderTree, Search, Star, X } from '@lucide/vue';
  import { normalizeBasicSearchText, type CategoryDto, type ProductCategoryAssignmentDto, type SubCategoryDto } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Card, CardContent, CardHeader, CardTitle } from '@sagrada-familia/ui/card';
  import { Checkbox } from '@sagrada-familia/ui/checkbox';
  import AiGeneratedBadge from '@/components/products/editor/AiGeneratedBadge.vue';
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
  import { getPrimaryCategoryDisplayLabel } from '@/lib/product-editor';

  const props = defineProps<{
    availableCategories: CategoryDto[];
    categories: ProductCategoryAssignmentDto[];
    error?: string;
    isAiGenerated?: boolean;
  }>();

  const emit = defineEmits<{
    'update:categories': [ categories: ProductCategoryAssignmentDto[] ];
  }>();

  const searchQuery = ref<string>( '' );
  const expandedCategoryIds = ref<number[]>( [] );
  const seenCategoriesWithSubs = new Set<number>();

  watch( () => props.categories, ( nextCategories ) => {
    if ( nextCategories.length === 0 ) {
      seenCategoriesWithSubs.clear();
      return;
    }

    for ( const item of nextCategories ) {
      if ( item.subCategoryIds.length > 0 && !seenCategoriesWithSubs.has( item.categoryId ) ) {
        seenCategoriesWithSubs.add( item.categoryId );
        if ( !expandedCategoryIds.value.includes( item.categoryId ) ) {
          expandedCategoryIds.value = [ ...expandedCategoryIds.value, item.categoryId ];
        }
      }
    }
  }, { immediate: true } );

  const primaryDisplayLabel = computed<string | null>( () => {
    return getPrimaryCategoryDisplayLabel( props.categories, props.availableCategories );
  } );

  const normalizedQuery = computed<string>( () => normalizeBasicSearchText( searchQuery.value ) );

  const visibleCategories = computed<CategoryDto[]>( () => {
    if ( !normalizedQuery.value ) {
      return props.availableCategories;
    }

    return props.availableCategories.filter( ( category ) => {
      if ( normalizeBasicSearchText( category.name ).includes( normalizedQuery.value ) ) {
        return true;
      }

      return category.subCategories.some( ( sub ) => normalizeBasicSearchText( sub.name ).includes( normalizedQuery.value ) );
    } );
  } );

  const getFilteredSubCategories = ( category: CategoryDto ): SubCategoryDto[] => {
    if ( !normalizedQuery.value || normalizeBasicSearchText( category.name ).includes( normalizedQuery.value ) ) {
      return category.subCategories;
    }

    return category.subCategories.filter( ( sub ) => normalizeBasicSearchText( sub.name ).includes( normalizedQuery.value ) );
  };

  const isCategorySelected = ( categoryId: number ): boolean => {
    return props.categories.some( ( item ) => item.categoryId === categoryId );
  };

  const isPrimaryParentCategory = ( categoryId: number ): boolean => {
    return props.categories.some( ( item ) => item.categoryId === categoryId && item.isPrimary && item.primarySubCategoryId === null );
  };

  const isPrimarySubCategory = ( categoryId: number, subId: number ): boolean => {
    return props.categories.some( ( item ) => (
      item.categoryId === categoryId && item.isPrimary && item.primarySubCategoryId === subId
    ) );
  };

  const isSubCategorySelected = ( categoryId: number, subId: number ): boolean => {
    const found = props.categories.find( ( item ) => item.categoryId === categoryId );
    return Boolean( found && found.subCategoryIds.includes( subId ) );
  };

  const getSelectedSubCount = ( categoryId: number ): number => {
    return props.categories.find( ( item ) => item.categoryId === categoryId )?.subCategoryIds.length ?? 0;
  };

  const isCategoryExpanded = ( categoryId: number ): boolean => {
    if ( normalizedQuery.value ) {
      const cat = props.availableCategories.find( ( item ) => item.id === categoryId );
      if ( cat && cat.subCategories.some( ( sub ) => normalizeBasicSearchText( sub.name ).includes( normalizedQuery.value ) ) ) {
        return true;
      }
    }

    return expandedCategoryIds.value.includes( categoryId );
  };

  const clearAllCategories = () => {
    expandedCategoryIds.value = [];
    seenCategoriesWithSubs.clear();
    searchQuery.value = '';
    emit( 'update:categories', [] );
  };

  const toggleExpand = ( categoryId: number ) => {
    if ( expandedCategoryIds.value.includes( categoryId ) ) {
      expandedCategoryIds.value = expandedCategoryIds.value.filter( ( item ) => item !== categoryId );
    } else {
      expandedCategoryIds.value = [ ...expandedCategoryIds.value, categoryId ];
    }
  };

  const removeCategory = ( categoryId: number ) => {
    const filtered = props.categories.filter( ( item ) => item.categoryId !== categoryId );
    if ( filtered.length > 0 && !filtered.some( ( item ) => item.isPrimary ) ) {
      const [ first, ...rest ] = filtered;
      if ( first ) {
        emit( 'update:categories', [
          { ...first, isPrimary: true, primarySubCategoryId: first.primarySubCategoryId ?? first.subCategoryIds[ 0 ] ?? null },
          ...rest
        ] );
        return;
      }
    }

    emit( 'update:categories', filtered );
  };

  const toggleCategory = ( categoryId: number ) => {
    if ( isCategorySelected( categoryId ) ) {
      removeCategory( categoryId );
      return;
    }

    const next: ProductCategoryAssignmentDto = {
      categoryId,
      subCategoryIds: [],
      isPrimary: props.categories.length === 0,
      primarySubCategoryId: null
    };

    if ( !expandedCategoryIds.value.includes( categoryId ) ) {
      expandedCategoryIds.value = [ ...expandedCategoryIds.value, categoryId ];
    }

    emit( 'update:categories', [ ...props.categories, next ] );
  };

  const setPrimaryParentCategory = ( categoryId: number ) => {
    const target = props.categories.find( ( item ) => item.categoryId === categoryId );
    if ( !target || target.subCategoryIds.length > 0 ) {
      return;
    }

    emit(
      'update:categories',
      props.categories.map( ( item ) => ( {
        ...item,
        isPrimary: item.categoryId === categoryId,
        primarySubCategoryId: null
      } ) )
    );
  };

  const setPrimarySubCategory = ( categoryId: number, subId: number ) => {
    emit(
      'update:categories',
      props.categories.map( ( item ) => {
        if ( item.categoryId !== categoryId ) {
          return {
            ...item,
            isPrimary: false,
            primarySubCategoryId: null
          };
        }

        const subCategoryIds = item.subCategoryIds.includes( subId )
          ? item.subCategoryIds
          : [ ...item.subCategoryIds, subId ];

        return {
          ...item,
          subCategoryIds,
          isPrimary: true,
          primarySubCategoryId: subId
        };
      } )
    );
  };

  const toggleSubCategory = ( categoryId: number, subId: number ) => {
    const existing = props.categories.find( ( item ) => item.categoryId === categoryId );

    if ( !existing ) {
      const hasPrimaryAlready = props.categories.some( ( item ) => item.isPrimary );
      const next: ProductCategoryAssignmentDto = {
        categoryId,
        subCategoryIds: [ subId ],
        isPrimary: !hasPrimaryAlready,
        primarySubCategoryId: !hasPrimaryAlready ? subId : null
      };
      emit( 'update:categories', [ ...props.categories, next ] );
      return;
    }

    const hasSub = existing.subCategoryIds.includes( subId );
    const nextSubs = hasSub
      ? existing.subCategoryIds.filter( ( item ) => item !== subId )
      : [ ...existing.subCategoryIds, subId ];

    emit(
      'update:categories',
      props.categories.map( ( item ) => {
        if ( item.categoryId !== categoryId ) {
          return item;
        }

        let nextPrimarySub = item.primarySubCategoryId;
        if ( !hasSub && item.isPrimary && item.primarySubCategoryId === null ) {
          nextPrimarySub = subId;
        } else if ( hasSub && item.primarySubCategoryId === subId ) {
          nextPrimarySub = nextSubs[ 0 ] ?? null;
        }

        return {
          ...item,
          subCategoryIds: nextSubs,
          primarySubCategoryId: nextPrimarySub
        };
      } )
    );
  };
</script>
