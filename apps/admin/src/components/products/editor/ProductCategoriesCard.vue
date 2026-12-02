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
        <li v-for="category in visibleCategories" :key="category.slug">
          <div class="flex items-center justify-between gap-1.5 rounded-xl px-2 py-1.5 transition-colors" :class="isCategorySelected( category.slug ) ? 'bg-surface/65' : 'hover:bg-surface/45'">
            <label class="flex flex-1 items-center gap-2.5 min-w-0 cursor-pointer" :for="`form-cat-${ category.slug }`">
              <Checkbox class="cursor-pointer" :id="`form-cat-${ category.slug }`" :model-value="isCategorySelected( category.slug )" @update:model-value="toggleCategory( category.slug )" />

              <span class="truncate text-xs sm:text-sm" :class="isCategorySelected( category.slug ) ? 'font-semibold text-foreground' : 'text-foreground/85'">
                {{ category.name }}
              </span>
            </label>

            <div class="flex items-center gap-1 shrink-0">
              <!-- Parent can only be marked as primary when it has NO selected subcategories -->
              <button type="button" class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer" v-if="isCategorySelected( category.slug ) && getSelectedSubCount( category.slug ) === 0" :aria-pressed="isPrimaryParentCategory( category.slug )" :class="isPrimaryParentCategory( category.slug ) ? 'border-primary bg-primary/15 text-gold-dark' : 'border-gold-light/50 bg-background text-muted-foreground hover:text-gold-dark hover:border-primary/60'" @click="setPrimaryParentCategory( category.slug )">
                <Star class="size-2.5" aria-hidden="true" :class="isPrimaryParentCategory( category.slug ) ? 'fill-primary text-primary' : ''" />
                <span>{{ isPrimaryParentCategory( category.slug ) ? 'Principal' : 'Tornar principal' }}</span>
              </button>

              <button type="button" class="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-surface hover:text-gold-dark transition-colors cursor-pointer" v-if="category.subCategories.length > 0" :aria-expanded="isCategoryExpanded( category.slug )" :aria-label="`Alternar subcategorias de ${ category.name }`" @click="toggleExpand( category.slug )">
                <span class="rounded-full bg-primary/15 px-1.5 py-0 text-[10px] font-semibold text-gold-dark tabular-nums" v-if="getSelectedSubCount( category.slug ) > 0">{{ getSelectedSubCount( category.slug ) }}</span>
                <span class="tabular-nums" v-else>{{ category.subCategories.length }}</span>
                <ChevronRight class="size-3.5 transition-transform duration-150 motion-reduce:transition-none" aria-hidden="true" :class="isCategoryExpanded( category.slug ) ? 'rotate-90 text-gold-dark' : ''" />
              </button>
            </div>
          </div>

          <ul class="ml-3 pl-3 mt-0.5 mb-1.5 border-l border-gold-light/35 space-y-0.5" v-if="isCategoryExpanded( category.slug )">
            <li v-for="sub in getFilteredSubCategories( category )" :key="sub.slug">
              <div class="flex items-center justify-between gap-1.5 rounded-lg px-2 py-1 hover:bg-surface/60 transition-colors">
                <label class="flex flex-1 items-center gap-2 min-w-0 text-xs cursor-pointer" :for="`form-sub-${ category.slug }-${ sub.slug }`">
                  <Checkbox class="cursor-pointer" :id="`form-sub-${ category.slug }-${ sub.slug }`" :model-value="isSubCategorySelected( category.slug, sub.slug )" @update:model-value="toggleSubCategory( category.slug, sub.slug )" />

                  <span class="truncate" :class="isSubCategorySelected( category.slug, sub.slug ) ? 'font-semibold text-gold-dark' : 'text-muted-foreground'">
                    {{ sub.name }}
                  </span>
                </label>

                <button type="button" class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors shrink-0 cursor-pointer" v-if="isSubCategorySelected( category.slug, sub.slug )" :aria-pressed="isPrimarySubCategory( category.slug, sub.slug )" :class="isPrimarySubCategory( category.slug, sub.slug ) ? 'border-primary bg-primary/15 text-gold-dark' : 'border-gold-light/50 bg-background text-muted-foreground hover:text-gold-dark hover:border-primary/60'" @click="setPrimarySubCategory( category.slug, sub.slug )">
                  <Star class="size-2.5" aria-hidden="true" :class="isPrimarySubCategory( category.slug, sub.slug ) ? 'fill-primary text-primary' : ''" />
                  <span>{{ isPrimarySubCategory( category.slug, sub.slug ) ? 'Principal' : 'Tornar principal' }}</span>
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
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Card, CardContent, CardHeader, CardTitle } from '@sagrada-familia/ui/card';
  import { Checkbox } from '@sagrada-familia/ui/checkbox';
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
  import { useCatalogStore } from '@/composables/useCatalogStore';
  import { normalizeSearchText } from '@/data/catalog-taxonomy';
  import type { AdminCategory, AdminSubCategory } from '@/data/categories';
  import { getPrimaryCategoryLabels, type ProductCategoryAssignment } from '@/data/products';

  const props = defineProps<{
    categories: ProductCategoryAssignment[];
    error?: string;
  }>();

  const emit = defineEmits<{
    'update:categories': [ categories: ProductCategoryAssignment[] ];
  }>();

  const { categories: storeCategories, getCategoryBySlug } = useCatalogStore();

  const searchQuery = ref<string>( '' );
  const expandedSlugs = ref<string[]>( [] );
  const seenCategoriesWithSubs = new Set<string>();

  watch( () => props.categories, ( nextCategories ) => {
    if ( nextCategories.length === 0 ) {
      seenCategoriesWithSubs.clear();
      return;
    }

    for ( const item of nextCategories ) {
      if ( item.subCategorySlugs.length > 0 && !seenCategoriesWithSubs.has( item.categorySlug ) ) {
        seenCategoriesWithSubs.add( item.categorySlug );
        if ( !expandedSlugs.value.includes( item.categorySlug ) ) {
          expandedSlugs.value = [ ...expandedSlugs.value, item.categorySlug ];
        }
      }
    }
  }, { immediate: true } );

  const primaryDisplayLabel = computed<string | null>( () => {
    const hasPrimary = props.categories.some( ( item ) => item.isPrimary );
    if ( !hasPrimary ) {
      return null;
    }

    return getPrimaryCategoryLabels( { categories: props.categories }, storeCategories.value ).primaryDisplayLabel;
  } );

  const normalizedQuery = computed<string>( () => normalizeSearchText( searchQuery.value ) );

  const visibleCategories = computed<AdminCategory[]>( () => {
    if ( !normalizedQuery.value ) {
      return storeCategories.value;
    }

    return storeCategories.value.filter( ( category ) => {
      if ( normalizeSearchText( category.name ).includes( normalizedQuery.value ) ) {
        return true;
      }

      return category.subCategories.some( ( sub ) => normalizeSearchText( sub.name ).includes( normalizedQuery.value ) );
    } );
  } );

  const getFilteredSubCategories = ( category: AdminCategory ): AdminSubCategory[] => {
    if ( !normalizedQuery.value || normalizeSearchText( category.name ).includes( normalizedQuery.value ) ) {
      return category.subCategories;
    }

    return category.subCategories.filter( ( sub ) => normalizeSearchText( sub.name ).includes( normalizedQuery.value ) );
  };

  const isCategorySelected = ( slug: string ): boolean => {
    return props.categories.some( ( item ) => item.categorySlug === slug );
  };

  const isPrimaryParentCategory = ( slug: string ): boolean => {
    return props.categories.some( ( item ) => item.categorySlug === slug && item.isPrimary && !item.primarySubCategorySlug );
  };

  const isPrimarySubCategory = ( categorySlug: string, subSlug: string ): boolean => {
    return props.categories.some( ( item ) => (
      item.categorySlug === categorySlug && item.isPrimary && item.primarySubCategorySlug === subSlug
    ) );
  };

  const isSubCategorySelected = ( categorySlug: string, subSlug: string ): boolean => {
    const found = props.categories.find( ( item ) => item.categorySlug === categorySlug );
    return Boolean( found && found.subCategorySlugs.includes( subSlug ) );
  };

  const getSelectedSubCount = ( categorySlug: string ): number => {
    return props.categories.find( ( item ) => item.categorySlug === categorySlug )?.subCategorySlugs.length ?? 0;
  };

  const isCategoryExpanded = ( slug: string ): boolean => {
    if ( normalizedQuery.value ) {
      const cat = getCategoryBySlug( slug );
      if ( cat && cat.subCategories.some( ( sub ) => normalizeSearchText( sub.name ).includes( normalizedQuery.value ) ) ) {
        return true;
      }
    }

    return expandedSlugs.value.includes( slug );
  };

  const clearAllCategories = () => {
    expandedSlugs.value = [];
    seenCategoriesWithSubs.clear();
    searchQuery.value = '';
    emit( 'update:categories', [] );
  };

  const toggleExpand = ( slug: string ) => {
    if ( expandedSlugs.value.includes( slug ) ) {
      expandedSlugs.value = expandedSlugs.value.filter( ( item ) => item !== slug );
    } else {
      expandedSlugs.value = [ ...expandedSlugs.value, slug ];
    }
  };

  const removeCategory = ( slug: string ) => {
    const filtered = props.categories.filter( ( item ) => item.categorySlug !== slug );
    if ( filtered.length > 0 && !filtered.some( ( item ) => item.isPrimary ) ) {
      const [ first, ...rest ] = filtered;
      if ( first ) {
        emit( 'update:categories', [
          { ...first, isPrimary: true, primarySubCategorySlug: first.primarySubCategorySlug ?? first.subCategorySlugs[ 0 ] },
          ...rest
        ] );
        return;
      }
    }

    emit( 'update:categories', filtered );
  };

  const toggleCategory = ( slug: string ) => {
    if ( isCategorySelected( slug ) ) {
      removeCategory( slug );
      return;
    }

    const next: ProductCategoryAssignment = {
      categorySlug: slug,
      subCategorySlugs: [],
      isPrimary: props.categories.length === 0,
      primarySubCategorySlug: undefined
    };

    if ( !expandedSlugs.value.includes( slug ) ) {
      expandedSlugs.value = [ ...expandedSlugs.value, slug ];
    }

    emit( 'update:categories', [ ...props.categories, next ] );
  };

  const setPrimaryParentCategory = ( slug: string ) => {
    const target = props.categories.find( ( item ) => item.categorySlug === slug );
    if ( !target || target.subCategorySlugs.length > 0 ) {
      return;
    }

    emit(
      'update:categories',
      props.categories.map( ( item ) => ( {
        ...item,
        isPrimary: item.categorySlug === slug,
        primarySubCategorySlug: undefined
      } ) )
    );
  };

  const setPrimarySubCategory = ( categorySlug: string, subSlug: string ) => {
    emit(
      'update:categories',
      props.categories.map( ( item ) => {
        if ( item.categorySlug !== categorySlug ) {
          return {
            ...item,
            isPrimary: false,
            primarySubCategorySlug: undefined
          };
        }

        const subCategorySlugs = item.subCategorySlugs.includes( subSlug )
          ? item.subCategorySlugs
          : [ ...item.subCategorySlugs, subSlug ];

        return {
          ...item,
          subCategorySlugs,
          isPrimary: true,
          primarySubCategorySlug: subSlug
        };
      } )
    );
  };

  const toggleSubCategory = ( categorySlug: string, subSlug: string ) => {
    const existing = props.categories.find( ( item ) => item.categorySlug === categorySlug );

    if ( !existing ) {
      const hasPrimaryAlready = props.categories.some( ( item ) => item.isPrimary );
      const next: ProductCategoryAssignment = {
        categorySlug,
        subCategorySlugs: [ subSlug ],
        isPrimary: !hasPrimaryAlready,
        primarySubCategorySlug: !hasPrimaryAlready ? subSlug : undefined
      };
      emit( 'update:categories', [ ...props.categories, next ] );
      return;
    }

    const hasSub = existing.subCategorySlugs.includes( subSlug );
    const nextSubs = hasSub
      ? existing.subCategorySlugs.filter( ( item ) => item !== subSlug )
      : [ ...existing.subCategorySlugs, subSlug ];

    emit(
      'update:categories',
      props.categories.map( ( item ) => {
        if ( item.categorySlug !== categorySlug ) {
          return item;
        }

        let nextPrimarySub = item.primarySubCategorySlug;
        if ( !hasSub && item.isPrimary && !item.primarySubCategorySlug ) {
          nextPrimarySub = subSlug;
        } else if ( hasSub && item.primarySubCategorySlug === subSlug ) {
          nextPrimarySub = nextSubs[ 0 ];
        }

        return {
          ...item,
          subCategorySlugs: nextSubs,
          primarySubCategorySlug: nextPrimarySub
        };
      } )
    );
  };
</script>
