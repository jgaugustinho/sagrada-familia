<template>
  <TooltipProvider :delay-duration="250">
    <Table>
      <TableHeader>
        <TableRow class="hover:bg-transparent">
          <TableHead class="w-11 pl-4">
            <Checkbox aria-label="Selecionar categorias desta página" class="cursor-pointer data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground data-[state=indeterminate]:border-primary" :disabled="entries.length === 0" :model-value="pageSelectionState" @update:model-value="emit( 'togglePageSelection' )">
              <Minus class="size-3.5 stroke-[2.5]" aria-hidden="true" v-if="pageSelectionState === 'indeterminate'" />
              <Check class="size-3.5 stroke-[2.5]" aria-hidden="true" v-else />
            </Checkbox>
          </TableHead>

          <TableHead class="min-w-[260px]">
            Categoria / Subcategoria
          </TableHead>

          <TableHead class="text-center whitespace-nowrap">
            Subcategorias
          </TableHead>

          <TableHead class="text-center whitespace-nowrap">
            Produtos
          </TableHead>

          <TableHead class="w-12 pr-4 text-right">
            <span class="sr-only">Ações</span>
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        <template v-if="entries.length > 0">
          <template v-for="entry in entries" :key="entry.category.id">
            <!-- Top-Level Category Row -->
            <TableRow :data-state="isCategorySelected( entry.category.id ) ? 'selected' : undefined" :class="isEditingCategory( entry.category.id ) ? 'bg-gold-bright/15 hover:bg-gold-bright/15' : ( entry.visibleSubCategories.length > 0 && isCategoryExpanded( entry ) ? 'bg-surface/35' : '' )">
              <TableCell class="relative pl-4">
                <span class="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-primary" aria-hidden="true" v-if="isEditingCategory( entry.category.id )" />
                <Checkbox class="cursor-pointer" :aria-label="`Selecionar ${ entry.category.name }`" :model-value="isCategorySelected( entry.category.id )" @update:model-value="emit( 'toggleCategorySelection', entry.category.id )" />
              </TableCell>

              <TableCell class="min-w-[260px]">
                <div class="flex items-center gap-2.5 min-w-0">
                  <button type="button" class="inline-flex items-center justify-center size-7 rounded-lg text-muted-foreground hover:text-gold-dark hover:bg-surface transition-colors shrink-0 cursor-pointer" v-if="entry.visibleSubCategories.length > 0" :class="isCategoryExpanded( entry ) ? 'bg-surface text-gold-dark' : ''" :aria-expanded="isCategoryExpanded( entry )" :aria-label="`Alternar subcategorias de ${ entry.category.name }`" @click="emit( 'toggleExpand', entry.category.id )">
                    <ChevronRight class="size-4 transition-transform duration-150 motion-reduce:transition-none" aria-hidden="true" :class="isCategoryExpanded( entry ) ? 'rotate-90 text-gold-dark' : ''" />
                  </button>

                  <span class="size-7 shrink-0" aria-hidden="true" v-else />

                  <div class="min-w-0 flex-1 space-y-0.5">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <button type="button" class="min-w-0 truncate text-left text-sm font-semibold text-foreground hover:text-gold-dark transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm cursor-pointer" @click="emit( 'editCategory', entry.category )">
                        {{ entry.category.name }}
                      </button>

                      <Badge variant="outline" class="rounded-full border-primary/50 bg-primary/15 px-1.5 py-0 text-[10px] font-semibold text-gold-dark shrink-0" v-if="isEditingCategory( entry.category.id )">
                        Editando
                      </Badge>
                    </div>

                    <div class="flex items-center gap-x-2 text-[11px] text-muted-foreground min-w-0">
                      <span class="font-mono tracking-tight shrink-0">/c/{{ entry.category.slug }}</span>

                      <span class="shrink-0" aria-hidden="true">&middot;</span>

                      <Tooltip>
                        <TooltipTrigger :as-child="true">
                          <span class="min-w-0 truncate text-gold-dark/90 cursor-default">
                            &dagger; {{ entry.category.eyebrow }}
                          </span>
                        </TooltipTrigger>

                        <TooltipContent side="bottom" align="start" class="max-w-xs whitespace-normal break-words leading-relaxed">
                          {{ entry.category.description }}
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                </div>
              </TableCell>

              <TableCell class="text-center whitespace-nowrap">
                <Badge variant="outline" class="rounded-full border-gold-light/60 bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-gold-dark tabular-nums" v-if="entry.category.subCategories.length > 0">
                  {{ entry.category.subCategories.length }}
                </Badge>

                <span class="text-xs text-muted-foreground/75" v-else>
                  0
                </span>
              </TableCell>

              <TableCell class="text-center whitespace-nowrap tabular-nums">
                <span class="text-xs sm:text-sm font-semibold text-foreground">
                  {{ entry.category.productCount }}
                </span>
              </TableCell>

              <TableCell class="pr-4 text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger :as-child="true">
                    <Button type="button" variant="ghost" size="icon-sm" class="rounded-lg text-muted-foreground hover:text-gold-dark hover:bg-surface cursor-pointer" :aria-label="`Ações para ${ entry.category.name }`">
                      <MoreHorizontal class="size-4" aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>

                  <DropdownMenuContent align="end" class="w-48">
                    <DropdownMenuItem @select="emit( 'editCategory', entry.category )">
                      <FilePenLine class="size-4 text-gold-dark" aria-hidden="true" />
                      <span>Editar</span>
                    </DropdownMenuItem>

                    <DropdownMenuItem @select="emit( 'createSubCategory', entry.category.id )">
                      <FolderPlus class="size-4 text-gold-dark" aria-hidden="true" />
                      <span>Nova subcategoria</span>
                    </DropdownMenuItem>

                    <DropdownMenuSeparator />

                    <DropdownMenuItem variant="destructive" @select="emit( 'deleteCategory', entry.category.id )">
                      <Trash2 class="size-4" aria-hidden="true" />
                      <span>Excluir</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>

            <!-- Expanded Subcategory Rows -->
            <template v-if="isCategoryExpanded( entry )">
              <TableRow class="group" v-for="sub in entry.visibleSubCategories" :key="sub.id" :data-state="isSubCategorySelected( entry.category.id, sub.id ) ? 'selected' : undefined" :class="isEditingSubCategory( sub.id ) ? 'bg-gold-bright/15 hover:bg-gold-bright/15' : ''">
                <TableCell class="relative pl-4">
                  <span class="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-primary" aria-hidden="true" v-if="isEditingSubCategory( sub.id )" />
                  <Checkbox class="cursor-pointer" :aria-label="`Selecionar subcategoria ${ sub.name }`" :disabled="isCategorySelected( entry.category.id )" :model-value="isSubCategorySelected( entry.category.id, sub.id )" @update:model-value="emit( 'toggleSubCategorySelection', entry.category.id, sub.id )" />
                </TableCell>

                <TableCell class="min-w-[260px]">
                  <div class="flex items-center gap-2.5 pl-10 min-w-0">
                    <CornerDownRight class="size-4 text-gold-light shrink-0" aria-hidden="true" />

                    <div class="min-w-0 flex-1 space-y-0.5">
                      <div class="flex items-center gap-1.5 min-w-0">
                        <button type="button" class="min-w-0 truncate text-left text-xs sm:text-sm font-normal hover:text-gold-dark transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm cursor-pointer" :class="isEditingSubCategory( sub.id ) ? 'text-foreground font-medium' : 'text-foreground/75 group-hover:text-foreground'" @click="emit( 'editSubCategory', entry.category, sub )">
                          {{ sub.name }}
                        </button>

                        <Badge variant="outline" class="rounded-full border-primary/50 bg-primary/15 px-1.5 py-0 text-[10px] font-semibold text-gold-dark shrink-0" v-if="isEditingSubCategory( sub.id )">
                          Editando
                        </Badge>
                      </div>

                      <p class="font-mono text-[11px] text-muted-foreground/75 truncate">
                        /c/{{ entry.category.slug }}/{{ sub.slug }}
                      </p>
                    </div>
                  </div>
                </TableCell>

                <TableCell class="text-center whitespace-nowrap">
                  <span class="text-xs text-muted-foreground/75">&mdash;</span>
                </TableCell>

                <TableCell class="text-center whitespace-nowrap tabular-nums">
                  <span class="text-xs font-medium text-muted-foreground">
                    {{ sub.productCount }}
                  </span>
                </TableCell>

                <TableCell class="pr-4 text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger :as-child="true">
                      <Button type="button" variant="ghost" size="icon-sm" class="rounded-lg text-muted-foreground hover:text-gold-dark hover:bg-surface cursor-pointer" :aria-label="`Ações para ${ sub.name }`">
                        <MoreHorizontal class="size-4" aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent align="end" class="w-44">
                      <DropdownMenuItem @select="emit( 'editSubCategory', entry.category, sub )">
                        <FilePenLine class="size-4 text-gold-dark" aria-hidden="true" />
                        <span>Editar</span>
                      </DropdownMenuItem>

                      <DropdownMenuSeparator />

                      <DropdownMenuItem variant="destructive" @select="emit( 'deleteSubCategory', sub.id )">
                        <Trash2 class="size-4" aria-hidden="true" />
                        <span>Excluir</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            </template>
          </template>
        </template>

        <TableEmpty :colspan="5" v-else-if="isLoading">
          <div class="py-10 text-center text-xs text-muted-foreground">
            Carregando categorias...
          </div>
        </TableEmpty>

        <TableEmpty :colspan="5" v-else>
          <Empty class="w-full max-w-md border-none bg-transparent py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FolderTree aria-hidden="true" />
              </EmptyMedia>

              <EmptyTitle>
                {{ hasSearchQuery ? 'Nenhuma categoria encontrada' : 'Nenhuma categoria cadastrada' }}
              </EmptyTitle>

              <EmptyDescription>
                {{ hasSearchQuery ? 'Não encontramos categorias ou subcategorias compatíveis com a sua busca.' : 'Utilize o formulário ao lado para cadastrar a primeira categoria da loja.' }}
              </EmptyDescription>
            </EmptyHeader>

            <EmptyContent v-if="hasSearchQuery">
              <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="emit( 'clearSearch' )">
                Limpar busca
              </Button>
            </EmptyContent>
          </Empty>
        </TableEmpty>
      </TableBody>
    </Table>
  </TooltipProvider>
</template>

<script setup lang="ts">
  import { Check, ChevronRight, CornerDownRight, FilePenLine, FolderPlus, FolderTree, Minus, MoreHorizontal, Trash2 } from '@lucide/vue';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Checkbox } from '@sagrada-familia/ui/checkbox';
  import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
  import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
  import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
  import type { CategoryDto, SubCategoryDto } from '@sagrada-familia/contracts';
  import type { CategoryEditingTarget, FilteredCategoryEntry } from '@/composables/useCategoriesPage';

  const props = defineProps<{
    entries: FilteredCategoryEntry[];
    hasSearchQuery: boolean;
    editingTarget: CategoryEditingTarget | null;
    pageSelectionState: boolean | 'indeterminate';
    isLoading?: boolean;
    isCategoryExpanded: ( entry: FilteredCategoryEntry ) => boolean;
    isCategorySelected: ( categoryId: number ) => boolean;
    isSubCategorySelected: ( parentId: number, subId: number ) => boolean;
  }>();

  const emit = defineEmits<{
    toggleExpand: [ categoryId: number ];
    togglePageSelection: [];
    toggleCategorySelection: [ categoryId: number ];
    toggleSubCategorySelection: [ parentId: number, subId: number ];
    editCategory: [ category: CategoryDto ];
    editSubCategory: [ parent: CategoryDto, sub: SubCategoryDto ];
    createSubCategory: [ parentId: number ];
    deleteCategory: [ categoryId: number ];
    deleteSubCategory: [ subId: number ];
    clearSearch: [];
  }>();

  const isEditingCategory = ( categoryId: number ): boolean => {
    return props.editingTarget?.type === 'category' && props.editingTarget.id === categoryId;
  };

  const isEditingSubCategory = ( subId: number ): boolean => {
    return props.editingTarget?.type === 'subcategory' && props.editingTarget.id === subId;
  };
</script>
