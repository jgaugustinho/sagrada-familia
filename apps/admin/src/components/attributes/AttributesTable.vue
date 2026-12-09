<template>
  <TooltipProvider :delay-duration="250">
    <Table>
      <TableHeader>
        <TableRow class="hover:bg-transparent">
          <TableHead class="w-11 pl-4">
            <Checkbox aria-label="Selecionar atributos desta página" class="cursor-pointer data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground data-[state=indeterminate]:border-primary" :disabled="attributes.length === 0" :model-value="pageSelectionState" @update:model-value="emit( 'togglePageSelection' )">
              <Minus class="size-3.5 stroke-[2.5]" aria-hidden="true" v-if="pageSelectionState === 'indeterminate'" />
              <Check class="size-3.5 stroke-[2.5]" aria-hidden="true" v-else />
            </Checkbox>
          </TableHead>

          <TableHead class="min-w-[240px]" :aria-sort="getAriaSort( 'name' )">
            <button type="button" class="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer" @click="emit( 'toggleSort', 'name' )">
              <span>Atributo</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'name' )" :class="sortBy === 'name' ? 'text-primary' : 'text-muted-foreground/60'" />
            </button>
          </TableHead>

          <TableHead class="whitespace-nowrap" :aria-sort="getAriaSort( 'type' )">
            <button type="button" class="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer" @click="emit( 'toggleSort', 'type' )">
              <span>Tipo</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'type' )" :class="sortBy === 'type' ? 'text-primary' : 'text-muted-foreground/60'" />
            </button>
          </TableHead>

          <TableHead class="text-center whitespace-nowrap" :aria-sort="getAriaSort( 'productCount' )">
            <button type="button" class="inline-flex items-center justify-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer mx-auto" @click="emit( 'toggleSort', 'productCount' )">
              <span>Produtos</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'productCount' )" :class="sortBy === 'productCount' ? 'text-primary' : 'text-muted-foreground/60'" />
            </button>
          </TableHead>

          <TableHead class="w-12 pr-4 text-right">
            <span class="sr-only">Ações</span>
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        <template v-if="attributes.length > 0">
          <TableRow v-for="attr in attributes" :key="attr.id" :data-state="isAttributeSelected( attr.id ) ? 'selected' : undefined" :class="editingAttributeId === attr.id ? 'bg-gold-bright/15 hover:bg-gold-bright/15' : ''">
            <TableCell class="relative pl-4">
              <span class="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-primary" aria-hidden="true" v-if="editingAttributeId === attr.id" />
              <Checkbox class="cursor-pointer" :aria-label="`Selecionar ${ attr.name }`" :model-value="isAttributeSelected( attr.id )" @update:model-value="emit( 'toggleAttributeSelection', attr.id )" />
            </TableCell>

            <TableCell class="min-w-[240px]">
              <div class="min-w-0 space-y-0.5">
                <div class="flex items-center gap-1.5 min-w-0">
                  <button type="button" class="min-w-0 truncate text-left text-sm font-semibold text-foreground hover:text-gold-dark transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm cursor-pointer" @click="emit( 'editAttribute', attr )">
                    {{ attr.name }}
                  </button>

                  <Badge variant="outline" class="rounded-full border-primary/50 bg-primary/15 px-1.5 py-0 text-[10px] font-semibold text-gold-dark shrink-0" v-if="editingAttributeId === attr.id">
                    Editando
                  </Badge>
                </div>

                <div class="flex items-center gap-x-2 text-[11px] text-muted-foreground min-w-0 whitespace-nowrap overflow-hidden">
                  <template v-if="attr.type !== 'free_text' && attr.isFilterable">
                    <span class="font-mono tracking-tight shrink-0">?{{ attr.slug }}</span>

                    <span class="shrink-0" aria-hidden="true">&middot;</span>
                  </template>

                  <!-- Options Preview -->
                  <div class="flex items-center gap-1 min-w-0" v-if="attr.type === 'options' && attr.values.length > 0">
                    <span class="inline-flex items-center rounded-full border border-gold-light/40 bg-surface/70 px-2 py-0 text-[10px] font-medium text-muted-foreground max-w-[110px] truncate" v-for="val in attr.values.slice( 0, 2 )" :key="val">
                      {{ val }}
                    </span>

                    <Tooltip v-if="attr.values.length > 2">
                      <TooltipTrigger :as-child="true">
                        <span class="inline-flex items-center rounded-full border border-gold-light/45 bg-surface px-1.5 py-0 text-[10px] font-semibold text-gold-dark cursor-default tabular-nums shrink-0">
                          +{{ attr.values.length - 2 }}
                        </span>
                      </TooltipTrigger>

                      <TooltipContent side="bottom" align="start" class="max-w-xs whitespace-normal break-words leading-relaxed">
                        {{ attr.values.slice( 2 ).join( ', ' ) }}
                      </TooltipContent>
                    </Tooltip>
                  </div>

                  <!-- Free Text Hint -->
                  <span class="italic text-muted-foreground/85 truncate" v-else-if="attr.type === 'free_text'">
                    Texto livre por produto
                  </span>

                  <!-- Numeric Unit Preview -->
                  <template v-else-if="attr.type === 'numeric'">
                    <span class="inline-flex items-center rounded-full border border-emerald-700/20 bg-emerald-600/10 px-2 py-0 text-[10px] font-medium text-emerald-800 shrink-0" v-if="attr.unit">
                      Unidade: {{ attr.unit }}
                    </span>
                    <span class="text-muted-foreground/80 truncate" v-else>
                      Sem unidade
                    </span>
                  </template>

                  <!-- Boolean Labels Preview -->
                  <span class="truncate" v-else-if="attr.type === 'boolean'">
                    {{ attr.values[ 0 ] ?? 'Sim' }} / {{ attr.values[ 1 ] ?? 'Não' }}
                  </span>
                </div>
              </div>
            </TableCell>

            <TableCell class="whitespace-nowrap">
              <div class="inline-flex flex-col items-start gap-1">
                <Badge variant="outline" class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold gap-1.5" :class="ATTRIBUTE_TYPE_META[ attr.type ].badgeClass">
                  <component class="size-3 shrink-0" aria-hidden="true" :is="ATTRIBUTE_TYPE_META[ attr.type ].icon" />
                  <span>{{ ATTRIBUTE_TYPE_META[ attr.type ].label }}</span>
                </Badge>

                <span class="inline-flex items-center gap-1 pl-1 text-[10px] font-medium" :class="attr.isFilterable ? 'text-gold-dark' : 'text-muted-foreground'">
                  <component class="size-2.5 shrink-0" aria-hidden="true" :is="attr.isFilterable ? Filter : FileText" />
                  <span>{{ attr.isFilterable ? 'Filtro da loja' : 'Apenas ficha' }}</span>
                </span>
              </div>
            </TableCell>

            <TableCell class="text-center whitespace-nowrap tabular-nums">
              <Tooltip v-if="attr.productCount > 0">
                <TooltipTrigger :as-child="true">
                  <span class="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-foreground cursor-default">
                    <span>{{ attr.productCount }}</span>
                    <Lock class="size-3 text-amber-700" aria-hidden="true" v-if="attr.variantProductCount > 0" />
                  </span>
                </TooltipTrigger>

                <TooltipContent side="top" class="max-w-xs whitespace-normal leading-relaxed">
                  {{ formatUsageBreakdown( attr ) }}
                </TooltipContent>
              </Tooltip>

              <span class="text-xs sm:text-sm font-semibold text-foreground" v-else>
                0
              </span>
            </TableCell>

            <TableCell class="pr-4 text-right">
              <DropdownMenu>
                <DropdownMenuTrigger :as-child="true">
                  <Button type="button" variant="ghost" size="icon-sm" class="rounded-lg text-muted-foreground hover:text-gold-dark hover:bg-surface cursor-pointer" :aria-label="`Ações para ${ attr.name }`">
                    <MoreHorizontal class="size-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" class="w-40">
                  <DropdownMenuItem @select="emit( 'editAttribute', attr )">
                    <FilePenLine class="size-4 text-gold-dark" aria-hidden="true" />
                    <span>Editar</span>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator />

                  <DropdownMenuItem variant="destructive" @select="emit( 'deleteAttribute', attr )">
                    <Trash2 class="size-4" aria-hidden="true" />
                    <span>Excluir</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        </template>

        <TableEmpty :colspan="5" v-else-if="isLoading">
          <div class="py-10 text-center text-xs text-muted-foreground">
            Carregando atributos...
          </div>
        </TableEmpty>

        <TableEmpty :colspan="5" v-else>
          <Empty class="w-full max-w-md border-none bg-transparent py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SlidersHorizontal aria-hidden="true" />
              </EmptyMedia>

              <EmptyTitle>
                {{ hasActiveFilters ? 'Nenhum atributo encontrado' : 'Nenhum atributo cadastrado' }}
              </EmptyTitle>

              <EmptyDescription>
                {{ hasActiveFilters ? 'Não encontramos atributos compatíveis com o filtro ou busca aplicada.' : 'Utilize o formulário ao lado para cadastrar o primeiro atributo da loja.' }}
              </EmptyDescription>
            </EmptyHeader>

            <EmptyContent v-if="hasActiveFilters">
              <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="emit( 'clearFilters' )">
                Limpar filtros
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
  import { ArrowDown, ArrowUp, ArrowUpDown, Check, FilePenLine, FileText, Filter, Lock, Minus, MoreHorizontal, SlidersHorizontal, Trash2 } from '@lucide/vue';
  import type { AttributeDto } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Checkbox } from '@sagrada-familia/ui/checkbox';
  import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
  import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
  import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
  import type { AttributeSortColumn, AttributeSortDirection } from '@/composables/useAttributesPage';
  import { ATTRIBUTE_TYPE_META } from '@/lib/attribute-types';

  const props = defineProps<{
    attributes: AttributeDto[];
    sortBy: AttributeSortColumn;
    sortDirection: AttributeSortDirection;
    hasActiveFilters: boolean;
    editingAttributeId: number | null;
    pageSelectionState: boolean | 'indeterminate';
    isLoading?: boolean;
    isAttributeSelected: ( attributeId: number ) => boolean;
  }>();

  const emit = defineEmits<{
    toggleSort: [ column: AttributeSortColumn ];
    togglePageSelection: [];
    toggleAttributeSelection: [ attributeId: number ];
    editAttribute: [ attr: AttributeDto ];
    deleteAttribute: [ attr: AttributeDto ];
    clearFilters: [];
  }>();

  const getSortIcon = ( column: AttributeSortColumn ): Component => {
    if ( props.sortBy !== column ) {
      return ArrowUpDown;
    }

    return props.sortDirection === 'asc' ? ArrowUp : ArrowDown;
  };

  const getAriaSort = ( column: AttributeSortColumn ): 'ascending' | 'descending' | 'none' => {
    if ( props.sortBy !== column ) {
      return 'none';
    }

    return props.sortDirection === 'asc' ? 'ascending' : 'descending';
  };

  const formatUsageBreakdown = ( attr: AttributeDto ): string => {
    const parts: string[] = [];
    if ( attr.productAttributeCount > 0 ) {
      parts.push( `${ attr.productAttributeCount } na ficha/filtro` );
    }
    if ( attr.variantProductCount > 0 ) {
      parts.push( `${ attr.variantProductCount } em variações` );
    }
    return parts.join( ' • ' );
  };
</script>
