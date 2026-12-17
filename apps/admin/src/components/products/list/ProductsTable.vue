<template>
  <TooltipProvider :delay-duration="250">
    <Table>
      <TableHeader>
        <TableRow class="hover:bg-transparent">
          <TableHead class="w-11 pl-4">
            <Checkbox aria-label="Selecionar produtos desta página" class="cursor-pointer data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground data-[state=indeterminate]:border-primary" :disabled="products.length === 0" :model-value="pageSelectionState" @update:model-value="emit( 'togglePageSelection' )">
              <Minus class="size-3.5 stroke-[2.5]" aria-hidden="true" v-if="pageSelectionState === 'indeterminate'" />
              <Check class="size-3.5 stroke-[2.5]" aria-hidden="true" v-else />
            </Checkbox>
          </TableHead>

          <TableHead class="min-w-[280px] max-w-[460px]" :aria-sort="getAriaSort( 'name' )">
            <button type="button" class="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer" @click="emit( 'toggleSort', 'name' )">
              <span>Produto</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'name' )" :class="sortBy === 'name' ? 'text-primary' : 'text-muted-foreground/60'" />
            </button>
          </TableHead>

          <TableHead v-if="visibleColumns.category">
            Categoria
          </TableHead>

          <TableHead v-if="visibleColumns.price" :aria-sort="getAriaSort( 'price' )">
            <button type="button" class="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer" @click="emit( 'toggleSort', 'price' )">
              <span>Preço</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'price' )" :class="sortBy === 'price' ? 'text-primary' : 'text-muted-foreground/60'" />
            </button>
          </TableHead>

          <TableHead class="text-center" v-if="visibleColumns.promotion" :aria-sort="getAriaSort( 'promotion' )">
            <button type="button" class="inline-flex items-center justify-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer mx-auto" @click="emit( 'toggleSort', 'promotion' )">
              <span>Promoção</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'promotion' )" :class="sortBy === 'promotion' ? 'text-primary' : 'text-muted-foreground/60'" />
            </button>
          </TableHead>

          <TableHead class="text-center" v-if="visibleColumns.stock" :aria-sort="getAriaSort( 'stock' )">
            <button type="button" class="inline-flex items-center justify-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer mx-auto" @click="emit( 'toggleSort', 'stock' )">
              <span>Estoque</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'stock' )" :class="sortBy === 'stock' ? 'text-primary' : 'text-muted-foreground/60'" />
            </button>
          </TableHead>

          <TableHead class="text-center" v-if="visibleColumns.status" :aria-sort="getAriaSort( 'status' )">
            <button type="button" class="inline-flex items-center justify-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer mx-auto" @click="emit( 'toggleSort', 'status' )">
              <span>Status</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'status' )" :class="sortBy === 'status' ? 'text-primary' : 'text-muted-foreground/60'" />
            </button>
          </TableHead>

          <TableHead class="text-center" v-if="visibleColumns.createdAt" :aria-sort="getAriaSort( 'createdAt' )">
            <button type="button" class="inline-flex items-center justify-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer mx-auto" @click="emit( 'toggleSort', 'createdAt' )">
              <span>Criado em</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'createdAt' )" :class="sortBy === 'createdAt' ? 'text-primary' : 'text-muted-foreground/60'" />
            </button>
          </TableHead>

          <TableHead class="text-center" v-if="visibleColumns.updatedAt" :aria-sort="getAriaSort( 'updatedAt' )">
            <button type="button" class="inline-flex items-center justify-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer mx-auto" @click="emit( 'toggleSort', 'updatedAt' )">
              <span>Atualizado em</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'updatedAt' )" :class="sortBy === 'updatedAt' ? 'text-primary' : 'text-muted-foreground/60'" />
            </button>
          </TableHead>

          <TableHead class="text-center" v-if="visibleColumns.updatedBy" :aria-sort="getAriaSort( 'updatedBy' )">
            <button type="button" class="inline-flex items-center justify-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer mx-auto" @click="emit( 'toggleSort', 'updatedBy' )">
              <span>Atualizado por</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'updatedBy' )" :class="sortBy === 'updatedBy' ? 'text-primary' : 'text-muted-foreground/60'" />
            </button>
          </TableHead>

          <TableHead class="w-12 pr-4 text-right">
            <span class="sr-only">Ações</span>
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        <template v-if="rows.length > 0">
          <TableRow v-for="row in rows" :key="row.product.id" :data-state="isRowSelected( row.product.id ) ? 'selected' : undefined">
            <TableCell class="pl-4">
              <Checkbox class="cursor-pointer" :aria-label="`Selecionar ${ row.product.name }`" :model-value="isRowSelected( row.product.id )" @update:model-value="emit( 'toggleRowSelection', row.product.id )" />
            </TableCell>

            <TableCell class="min-w-[280px] max-w-[460px]">
              <div class="flex items-center gap-3 min-w-0">
                <img class="size-11 rounded-lg border border-gold-light/35 bg-surface/60 object-cover shrink-0 shadow-warm-sm" loading="lazy" v-if="row.product.coverImageUrl" :src="row.product.coverImageUrl" :alt="row.product.name" />
                <div class="size-11 rounded-lg border border-gold-light/35 bg-surface/60 flex items-center justify-center shrink-0 shadow-warm-sm text-muted-foreground/70" aria-hidden="true" v-else>
                  <Package class="size-5" />
                </div>

                <div class="min-w-0 flex-1 space-y-0.5">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <Tooltip>
                      <TooltipTrigger :as-child="true">
                        <RouterLink class="min-w-0 truncate text-left text-sm font-semibold text-foreground hover:text-gold-dark transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm cursor-pointer" :to="{ name: 'product-edit', params: { id: String( row.product.id ) } }">
                          {{ row.product.name }}
                        </RouterLink>
                      </TooltipTrigger>

                      <TooltipContent side="top" align="start" class="max-w-xs whitespace-normal break-words leading-snug">
                        {{ row.product.name }}
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger :as-child="true">
                        <button type="button" class="inline-flex items-center justify-center size-6 rounded-md text-muted-foreground/70 hover:text-gold-dark hover:bg-surface transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" :aria-label="`Edição rápida de ${ row.product.name }`" @click="emit( 'view', row.product )">
                          <PanelRightOpen class="size-3.5" aria-hidden="true" />
                        </button>
                      </TooltipTrigger>

                      <TooltipContent side="top">
                        Edição rápida
                      </TooltipContent>
                    </Tooltip>
                  </div>

                  <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span class="font-mono tracking-tight" v-if="!row.product.hasVariants && row.product.sku">{{ row.product.sku }}</span>

                    <Tooltip v-if="row.product.hasVariants">
                      <TooltipTrigger :as-child="true">
                        <span class="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-foreground/80 cursor-default">
                          <Layers class="size-3 text-gold-dark" aria-hidden="true" />
                          {{ row.product.variantCount }} {{ row.product.variantCount === 1 ? 'variação' : 'variações' }}
                        </span>
                      </TooltipTrigger>

                      <TooltipContent side="bottom" align="start" class="max-w-xs whitespace-normal break-words font-mono text-[11px]">
                        SKUs: {{ row.allSkus.join( ', ' ) || 'Sem SKUs definidos' }}
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </div>
              </div>
            </TableCell>

            <TableCell class="min-w-[165px] whitespace-nowrap" v-if="visibleColumns.category">
              <div class="space-y-0.5">
                <div class="flex items-center gap-1.5">
                  <p class="text-sm font-medium text-foreground leading-snug">
                    {{ row.categorySummary.categoryLabel }}
                  </p>

                  <Tooltip v-if="row.categorySummary.extraCategoryCount > 0">
                    <TooltipTrigger :as-child="true">
                      <Badge variant="outline" class="rounded-full border-gold-light/60 bg-surface px-1.5 py-0 text-[10px] font-semibold text-gold-dark tabular-nums">
                        +{{ row.categorySummary.extraCategoryCount }}
                      </Badge>
                    </TooltipTrigger>

                    <TooltipContent side="top" align="start" class="max-w-xs whitespace-normal break-words">
                      {{ row.categorySummary.allCategoryLabels.join( ' • ' ) }}
                    </TooltipContent>
                  </Tooltip>
                </div>

                <p class="text-xs text-muted-foreground leading-snug">
                  {{ row.categorySummary.subCategoryLabel }}
                </p>
              </div>
            </TableCell>

            <TableCell class="text-left whitespace-nowrap" v-if="visibleColumns.price">
              <div class="space-y-0.5 tabular-nums">
                <p class="text-sm font-semibold text-foreground">
                  <span class="text-[11px] font-normal text-muted-foreground mr-1" v-if="row.product.hasPriceRange">A partir de</span>
                  {{ formatCurrencyCents( row.product.minPriceCents ) }}
                </p>
                <p class="text-xs text-muted-foreground line-through" v-if="row.product.discountPercent !== null && row.product.compareAtPriceCents !== null">
                  {{ formatCurrencyCents( row.product.compareAtPriceCents ) }}
                </p>
              </div>
            </TableCell>

            <TableCell class="text-center whitespace-nowrap" v-if="visibleColumns.promotion">
              <Badge variant="outline" class="rounded-full border-gold-light bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-gold-dark tabular-nums" v-if="row.product.discountPercent !== null">
                <Tag class="size-3" aria-hidden="true" />
                -{{ row.product.discountPercent }}% &middot; Em oferta
              </Badge>
              <span class="text-xs text-muted-foreground/75" v-else>
                &mdash;
              </span>
            </TableCell>

            <TableCell class="text-center whitespace-nowrap" v-if="visibleColumns.stock">
              <div class="inline-flex items-center justify-center gap-2">
                <span class="text-xs sm:text-sm font-semibold text-foreground tabular-nums min-w-[46px]" v-if="row.product.stock !== null">
                  {{ row.product.stock }} un.
                </span>

                <Badge variant="outline" class="rounded-full px-2 py-0.5 text-[11px] font-medium" :class="row.stockMeta.badgeClass">
                  <span class="size-1.5 rounded-full" aria-hidden="true" :class="row.stockMeta.dotClass" />
                  {{ row.stockMeta.shortLabel }}
                </Badge>
              </div>
            </TableCell>

            <TableCell class="text-center whitespace-nowrap" v-if="visibleColumns.status">
              <Badge variant="outline" class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" :class="row.statusMeta.badgeClass">
                <span class="size-1.5 rounded-full" aria-hidden="true" :class="row.statusMeta.dotClass" />
                {{ row.statusMeta.label }}
              </Badge>
            </TableCell>

            <TableCell class="text-center whitespace-nowrap tabular-nums" v-if="visibleColumns.createdAt">
              <div class="flex flex-col items-center leading-tight">
                <span class="text-xs font-medium text-foreground">{{ formatShortDate( row.product.createdAt ) }}</span>
                <span class="mt-0.5 text-[11px] text-muted-foreground">{{ formatTime( row.product.createdAt ) }} · {{ formatRelativeTimespan( row.product.createdAt ) }}</span>
              </div>
            </TableCell>

            <TableCell class="text-center whitespace-nowrap tabular-nums" v-if="visibleColumns.updatedAt">
              <div class="flex flex-col items-center leading-tight">
                <span class="text-xs font-medium text-foreground">{{ formatShortDate( row.product.updatedAt ) }}</span>
                <span class="mt-0.5 text-[11px] text-muted-foreground">{{ formatTime( row.product.updatedAt ) }} · {{ formatRelativeTimespan( row.product.updatedAt ) }}</span>
              </div>
            </TableCell>

            <TableCell class="text-center whitespace-nowrap" v-if="visibleColumns.updatedBy">
              <span class="text-xs font-medium text-foreground">
                {{ row.product.updatedByName }}
              </span>
            </TableCell>

            <TableCell class="pr-4 text-right">
              <DropdownMenu>
                <DropdownMenuTrigger :as-child="true">
                  <Button type="button" variant="ghost" size="icon-sm" class="rounded-lg text-muted-foreground hover:text-gold-dark hover:bg-surface cursor-pointer" :disabled="isMutating" :aria-label="`Ações para ${ row.product.name }`">
                    <MoreHorizontal class="size-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" class="w-48">
                  <DropdownMenuItem @select="emit( 'view', row.product )">
                    <PanelRightOpen class="size-4 text-gold-dark" aria-hidden="true" />
                    <span>Edição rápida</span>
                  </DropdownMenuItem>

                  <DropdownMenuItem @select="emit( 'edit', row.product )">
                    <FilePenLine class="size-4 text-gold-dark" aria-hidden="true" />
                    <span>Edição completa</span>
                  </DropdownMenuItem>

                  <DropdownMenuItem @select="emit( 'duplicate', row.product )">
                    <Copy class="size-4 text-gold-dark" aria-hidden="true" />
                    <span>Duplicar</span>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator />

                  <DropdownMenuItem v-if="row.product.status !== 'active'" @select="emit( 'changeStatus', row.product, 'active' )">
                    <CheckCircle2 class="size-4 text-emerald-700" aria-hidden="true" />
                    <span>Publicar produto</span>
                  </DropdownMenuItem>

                  <DropdownMenuItem v-if="row.product.status !== 'draft'" @select="emit( 'changeStatus', row.product, 'draft' )">
                    <FileEdit class="size-4 text-indigo-600" aria-hidden="true" />
                    <span>Mover para rascunho</span>
                  </DropdownMenuItem>

                  <DropdownMenuItem v-if="row.product.status !== 'archived'" @select="emit( 'changeStatus', row.product, 'archived' )">
                    <Archive class="size-4 text-slate-600" aria-hidden="true" />
                    <span>Arquivar</span>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator />

                  <DropdownMenuItem variant="destructive" @select="emit( 'delete', row.product )">
                    <Trash2 class="size-4" aria-hidden="true" />
                    <span>Excluir</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        </template>

        <TableEmpty :colspan="totalColumnCount" v-else-if="isLoading">
          <div class="py-10 text-center text-xs text-muted-foreground">
            Carregando produtos...
          </div>
        </TableEmpty>

        <TableEmpty :colspan="totalColumnCount" v-else>
          <Empty class="w-full max-w-lg border-none bg-transparent py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <PackageSearch aria-hidden="true" />
              </EmptyMedia>

              <EmptyTitle>
                {{ hasActiveFilters ? 'Nenhum produto encontrado com esses filtros' : 'Nenhum produto cadastrado no momento' }}
              </EmptyTitle>

              <EmptyDescription>
                {{ hasActiveFilters ? 'Ajuste os critérios de busca, status, categoria, estoque ou promoção para visualizar mais itens do acervo.' : 'Adicione o primeiro item ao catálogo da Sagrada Família para começar.' }}
              </EmptyDescription>
            </EmptyHeader>

            <EmptyContent>
              <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" v-if="hasActiveFilters" @click="emit( 'clearFilters' )">
                Limpar filtros
              </Button>

              <Button class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark shadow-warm-sm cursor-pointer" :as-child="true">
                <RouterLink :to="{ name: 'product-create' }">
                  <Plus class="size-4" aria-hidden="true" />
                  <span>Novo Produto</span>
                </RouterLink>
              </Button>
            </EmptyContent>
          </Empty>
        </TableEmpty>
      </TableBody>
    </Table>
  </TooltipProvider>
</template>

<script setup lang="ts">
  import type { Component } from 'vue';
  import { computed } from 'vue';
  import { Archive, ArrowDown, ArrowUp, ArrowUpDown, Check, CheckCircle2, Copy, FileEdit, FilePenLine, Layers, Minus, MoreHorizontal, Package, PackageSearch, PanelRightOpen, Plus, Tag, Trash2 } from '@lucide/vue';
  import { RouterLink } from 'vue-router';
  import type { ProductListItemDto, ProductSortColumn, ProductSortDirection, ProductStatus } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Checkbox } from '@sagrada-familia/ui/checkbox';
  import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
  import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
  import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
  import type { ToggleableColumnKey } from '@/composables/useProductsTable';
  import { formatCurrencyCents, formatRelativeTimespan, formatShortDate, formatTime, getPrimaryCategorySummary, getProductAllSkus, getProductStatusMeta, getStockStatusMeta } from '@/lib/products';

  const props = defineProps<{
    products: ProductListItemDto[];
    sortBy: ProductSortColumn;
    sortDirection: ProductSortDirection;
    visibleColumns: Record<ToggleableColumnKey, boolean>;
    pageSelectionState: boolean | 'indeterminate';
    isRowSelected: ( id: number ) => boolean;
    hasActiveFilters: boolean;
    isLoading?: boolean;
    isMutating?: boolean;
  }>();

  const emit = defineEmits<{
    toggleSort: [ column: ProductSortColumn ];
    togglePageSelection: [];
    toggleRowSelection: [ id: number ];
    view: [ product: ProductListItemDto ];
    edit: [ product: ProductListItemDto ];
    duplicate: [ product: ProductListItemDto ];
    changeStatus: [ product: ProductListItemDto, status: ProductStatus ];
    delete: [ product: ProductListItemDto ];
    clearFilters: [];
  }>();

  const rows = computed( () => {
    return props.products.map( ( product ) => ( {
      product,
      allSkus: getProductAllSkus( product ),
      categorySummary: getPrimaryCategorySummary( product ),
      stockMeta: getStockStatusMeta( product.stock ),
      statusMeta: getProductStatusMeta( product.status )
    } ) );
  } );

  const totalColumnCount = computed( () => {
    const toggleableVisible = Object.values( props.visibleColumns ).filter( Boolean ).length;
    return 3 + toggleableVisible;
  } );

  const getSortIcon = ( column: ProductSortColumn ): Component => {
    if ( props.sortBy !== column ) {
      return ArrowUpDown;
    }

    return props.sortDirection === 'asc' ? ArrowUp : ArrowDown;
  };

  const getAriaSort = ( column: ProductSortColumn ): 'ascending' | 'descending' | 'none' => {
    if ( props.sortBy !== column ) {
      return 'none';
    }

    return props.sortDirection === 'asc' ? 'ascending' : 'descending';
  };
</script>
