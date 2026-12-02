<template>
  <div v-if="selectedCount > 0">
    <!-- Inline Contextual Bulk Action Bar (Delete Only) -->
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-gold-light/40 bg-primary/[0.08] px-4 py-2.5 sm:px-6">
      <div class="flex items-center gap-2.5">
        <span class="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full bg-primary text-xs font-semibold text-primary-foreground tabular-nums shadow-warm-sm shrink-0">
          {{ selectedCount }}
        </span>

        <span class="text-xs sm:text-sm font-semibold text-foreground">
          {{ selectedCount === 1 ? 'item selecionado' : 'itens selecionados' }}
        </span>

        <button type="button" class="text-xs font-semibold text-gold-dark hover:text-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm" @click="emit( 'clearSelection' )">
          Limpar
        </button>
      </div>

      <Button type="button" variant="destructive" size="sm" class="h-8 rounded-lg px-3 text-xs font-semibold shadow-warm-sm cursor-pointer" @click="emit( 'openDeleteModal' )">
        <Trash2 class="size-3.5" aria-hidden="true" />
        <span>Excluir selecionadas</span>
      </Button>
    </div>

    <!-- Cross-Page Selection Banner -->
    <div class="flex flex-wrap items-center justify-center gap-2 border-b border-gold-light/30 bg-surface/65 px-4 py-2 sm:px-6 text-xs text-foreground text-center" v-if="showSelectAllBanner">
      <template v-if="!selectAllMatching">
        <span>
          Todas as <strong class="font-semibold tabular-nums">{{ pageCount }}</strong> categorias desta página estão selecionadas.
        </span>

        <button type="button" class="link-editorial font-semibold text-gold-dark hover:text-primary transition-colors cursor-pointer" @click="emit( 'selectAllFiltered' )">
          Selecionar todas as {{ totalFiltered }} categorias filtradas
        </button>
      </template>

      <template v-else>
        <span>
          Todas as <strong class="font-semibold tabular-nums">{{ totalFiltered }}</strong> categorias filtradas estão selecionadas.
        </span>

        <button type="button" class="link-editorial font-semibold text-gold-dark hover:text-primary transition-colors cursor-pointer" @click="emit( 'clearSelection' )">
          Limpar seleção
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { Trash2 } from '@lucide/vue';
  import { Button } from '@sagrada-familia/ui/button';

  defineProps<{
    selectedCount: number;
    pageCount: number;
    totalFiltered: number;
    selectAllMatching: boolean;
    showSelectAllBanner: boolean;
  }>();

  const emit = defineEmits<{
    clearSelection: [];
    selectAllFiltered: [];
    openDeleteModal: [];
  }>();
</script>
