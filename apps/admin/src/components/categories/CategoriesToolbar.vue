<template>
  <div class="border-b border-gold-light/25 px-4 py-3.5 sm:px-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
      <!-- Live Search Input -->
      <InputGroup class="w-full sm:max-w-sm">
        <InputGroupAddon align="inline-start">
          <Search class="size-4" aria-hidden="true" />
        </InputGroupAddon>

        <InputGroupInput type="search" aria-label="Buscar categoria, subcategoria ou slug" placeholder="Buscar categoria, subcategoria ou slug..." :model-value="searchQuery" @update:model-value="emit( 'update:searchQuery', String( $event ) )" />

        <InputGroupAddon align="inline-end" v-if="searchQuery.trim().length > 0">
          <InputGroupButton aria-label="Limpar busca" @click="emit( 'update:searchQuery', '' )">
            <X class="size-3.5" aria-hidden="true" />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>

      <div class="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
        <span class="text-xs text-muted-foreground tabular-nums">
          {{ totalFiltered }} {{ totalFiltered === 1 ? 'categoria' : 'categorias' }}
        </span>

        <Button type="button" variant="outline" size="sm" class="h-9 rounded-xl border-gold-light/55 bg-background/85 px-3 text-xs font-semibold text-foreground hover:bg-surface hover:text-gold-dark shadow-warm-sm cursor-pointer" :disabled="!hasExpandableCategories" @click="emit( 'toggleExpandAll' )">
          <component class="size-3.5 text-gold-dark" aria-hidden="true" :is="areAllExpanded ? ChevronsDownUp : ChevronsUpDown" />
          <span>{{ areAllExpanded ? 'Recolher todas' : 'Expandir todas' }}</span>
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ChevronsDownUp, ChevronsUpDown, Search, X } from '@lucide/vue';
  import { Button } from '@sagrada-familia/ui/button';
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';

  defineProps<{
    searchQuery: string;
    totalFiltered: number;
    hasExpandableCategories: boolean;
    areAllExpanded: boolean;
  }>();

  const emit = defineEmits<{
    'update:searchQuery': [ value: string ];
    toggleExpandAll: [];
  }>();
</script>
