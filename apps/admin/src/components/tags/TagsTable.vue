<template>
  <TooltipProvider :delay-duration="250">
    <Table>
      <TableHeader>
        <TableRow class="hover:bg-transparent">
          <TableHead class="w-11 pl-4">
            <Checkbox aria-label="Selecionar tags desta página" class="cursor-pointer data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground data-[state=indeterminate]:border-primary" :disabled="tags.length === 0" :model-value="pageSelectionState" @update:model-value="emit( 'togglePageSelection' )">
              <Minus class="size-3.5 stroke-[2.5]" aria-hidden="true" v-if="pageSelectionState === 'indeterminate'" />
              <Check class="size-3.5 stroke-[2.5]" aria-hidden="true" v-else />
            </Checkbox>
          </TableHead>

          <TableHead class="min-w-[220px]" :aria-sort="getAriaSort( 'name' )">
            <button type="button" class="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer" @click="emit( 'toggleSort', 'name' )">
              <span>Tag</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'name' )" :class="sortBy === 'name' ? 'text-primary' : 'text-muted-foreground/60'" />
            </button>
          </TableHead>

          <TableHead class="whitespace-nowrap" :aria-sort="getAriaSort( 'group' )">
            <button type="button" class="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.12em] hover:text-gold-dark transition-colors cursor-pointer" @click="emit( 'toggleSort', 'group' )">
              <span>Grupo</span>
              <component class="size-3.5" aria-hidden="true" :is="getSortIcon( 'group' )" :class="sortBy === 'group' ? 'text-primary' : 'text-muted-foreground/60'" />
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
        <template v-if="tags.length > 0">
          <TableRow v-for="tag in tags" :key="tag.id" :data-state="isTagSelected( tag.id ) ? 'selected' : undefined" :class="editingTagId === tag.id ? 'bg-gold-bright/15 hover:bg-gold-bright/15' : ''">
            <TableCell class="relative pl-4">
              <span class="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-primary" aria-hidden="true" v-if="editingTagId === tag.id" />
              <Checkbox class="cursor-pointer" :aria-label="`Selecionar ${ tag.name }`" :model-value="isTagSelected( tag.id )" @update:model-value="emit( 'toggleTagSelection', tag.id )" />
            </TableCell>

            <TableCell class="min-w-[220px]">
              <div class="min-w-0 space-y-0.5">
                <div class="flex items-center gap-1.5 min-w-0">
                  <button type="button" class="min-w-0 truncate text-left text-sm font-semibold text-foreground hover:text-gold-dark transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm cursor-pointer" @click="emit( 'editTag', tag )">
                    {{ tag.name }}
                  </button>

                  <Badge variant="outline" class="rounded-full border-primary/50 bg-primary/15 px-1.5 py-0 text-[10px] font-semibold text-gold-dark shrink-0" v-if="editingTagId === tag.id">
                    Editando
                  </Badge>
                </div>

                <div class="flex items-center gap-x-2 text-[11px] text-muted-foreground min-w-0 whitespace-nowrap overflow-hidden">
                  <span class="font-mono tracking-tight shrink-0">/?tag={{ tag.slug }}</span>

                  <template v-if="tag.aliases.length > 0">
                    <span class="shrink-0" aria-hidden="true">&middot;</span>

                    <div class="flex items-center gap-1 min-w-0">
                      <span class="inline-flex items-center rounded-full border border-gold-light/40 bg-surface/70 px-2 py-0 text-[10px] font-medium text-muted-foreground max-w-[120px] truncate" v-for="alias in tag.aliases.slice( 0, 2 )" :key="alias">
                        {{ alias }}
                      </span>

                      <Tooltip v-if="tag.aliases.length > 2">
                        <TooltipTrigger :as-child="true">
                          <span class="inline-flex items-center rounded-full border border-gold-light/45 bg-surface px-1.5 py-0 text-[10px] font-semibold text-gold-dark cursor-default tabular-nums shrink-0">
                            +{{ tag.aliases.length - 2 }}
                          </span>
                        </TooltipTrigger>

                        <TooltipContent side="bottom" align="start" class="max-w-xs whitespace-normal break-words leading-relaxed">
                          {{ tag.aliases.slice( 2 ).join( ', ' ) }}
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  </template>
                </div>
              </div>
            </TableCell>

            <TableCell class="whitespace-nowrap">
              <Badge variant="outline" class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold gap-1.5" :class="TAG_GROUP_META[ tag.group ].badgeClass">
                <component class="size-3 shrink-0" aria-hidden="true" :is="TAG_GROUP_META[ tag.group ].icon" />
                <span>{{ TAG_GROUP_META[ tag.group ].label }}</span>
              </Badge>
            </TableCell>

            <TableCell class="text-center whitespace-nowrap tabular-nums">
              <span class="text-xs sm:text-sm font-semibold text-foreground">
                {{ tag.productCount }}
              </span>
            </TableCell>

            <TableCell class="pr-4 text-right">
              <DropdownMenu>
                <DropdownMenuTrigger :as-child="true">
                  <Button type="button" variant="ghost" size="icon-sm" class="rounded-lg text-muted-foreground hover:text-gold-dark hover:bg-surface cursor-pointer" :aria-label="`Ações para ${ tag.name }`">
                    <MoreHorizontal class="size-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" class="w-40">
                  <DropdownMenuItem @select="emit( 'editTag', tag )">
                    <FilePenLine class="size-4 text-gold-dark" aria-hidden="true" />
                    <span>Editar</span>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator />

                  <DropdownMenuItem variant="destructive" @select="emit( 'deleteTag', tag )">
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
            Carregando tags...
          </div>
        </TableEmpty>

        <TableEmpty :colspan="5" v-else>
          <Empty class="w-full max-w-md border-none bg-transparent py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Tags aria-hidden="true" />
              </EmptyMedia>

              <EmptyTitle>
                {{ hasActiveFilters ? 'Nenhuma tag encontrada' : 'Nenhuma tag cadastrada' }}
              </EmptyTitle>

              <EmptyDescription>
                {{ hasActiveFilters ? 'Não encontramos tags compatíveis com o filtro ou busca aplicada.' : 'Utilize o formulário ao lado para cadastrar a primeira tag da loja.' }}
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
  import { ArrowDown, ArrowUp, ArrowUpDown, Check, FilePenLine, Minus, MoreHorizontal, Tags, Trash2 } from '@lucide/vue';
  import type { TagDto } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Checkbox } from '@sagrada-familia/ui/checkbox';
  import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
  import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
  import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
  import type { TagSortColumn, TagSortDirection } from '@/composables/useTagsPage';
  import { TAG_GROUP_META } from '@/lib/tag-groups';

  const props = defineProps<{
    tags: TagDto[];
    sortBy: TagSortColumn;
    sortDirection: TagSortDirection;
    hasActiveFilters: boolean;
    editingTagId: number | null;
    pageSelectionState: boolean | 'indeterminate';
    isLoading?: boolean;
    isTagSelected: ( tagId: number ) => boolean;
  }>();

  const emit = defineEmits<{
    toggleSort: [ column: TagSortColumn ];
    togglePageSelection: [];
    toggleTagSelection: [ tagId: number ];
    editTag: [ tag: TagDto ];
    deleteTag: [ tag: TagDto ];
    clearFilters: [];
  }>();

  const getSortIcon = ( column: TagSortColumn ): Component => {
    if ( props.sortBy !== column ) {
      return ArrowUpDown;
    }

    return props.sortDirection === 'asc' ? ArrowUp : ArrowDown;
  };

  const getAriaSort = ( column: TagSortColumn ): 'ascending' | 'descending' | 'none' => {
    if ( props.sortBy !== column ) {
      return 'none';
    }

    return props.sortDirection === 'asc' ? 'ascending' : 'descending';
  };
</script>
