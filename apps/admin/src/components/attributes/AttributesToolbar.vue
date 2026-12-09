<template>
  <div class="border-b border-gold-light/25 px-4 py-3.5 sm:px-6">
    <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
      <!-- Type Filter Tabs with Live Counts -->
      <Tabs class="w-full lg:w-auto min-w-0" :model-value="activeType" @update:model-value="handleTypeTabUpdate">
        <TabsList class="w-full sm:w-auto min-h-9 overflow-x-auto overflow-y-hidden justify-start p-1">
          <TabsTrigger class="h-7 px-2.5 py-0.5 text-xs shrink-0" v-for="tab in typeTabs" :key="tab.value" :value="tab.value">
            <span>{{ tab.label }}</span>
            <span class="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-[10px] font-semibold leading-none tabular-nums transition-colors" :class="activeType === tab.value ? 'bg-primary/15 text-gold-dark' : 'bg-background text-muted-foreground'">
              {{ typeCounts[ tab.value ] }}
            </span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <!-- Live Search Input -->
      <InputGroup class="w-full lg:w-[250px] xl:w-[270px] shrink-0">
        <InputGroupAddon align="inline-start">
          <Search class="size-4" aria-hidden="true" />
        </InputGroupAddon>

        <InputGroupInput type="search" aria-label="Buscar por nome, slug ou valor" placeholder="Buscar por nome, slug ou valor..." v-model="searchQuery" />

        <InputGroupAddon align="inline-end" v-if="searchQuery.trim().length > 0">
          <InputGroupButton aria-label="Limpar busca" @click="searchQuery = ''">
            <X class="size-3.5" aria-hidden="true" />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { Search, X } from '@lucide/vue';
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
  import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
  import type { AttributeTypeFilter } from '@/composables/useAttributesPage';
  import { ATTRIBUTE_TYPE_META } from '@/lib/attribute-types';

  defineProps<{
    activeType: AttributeTypeFilter;
    typeCounts: Record<AttributeTypeFilter, number>;
  }>();

  const emit = defineEmits<{
    'update:activeType': [ value: AttributeTypeFilter ];
  }>();

  const searchQuery = defineModel<string>( 'searchQuery', { required: true } );

  const typeTabs: { value: AttributeTypeFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'free_text', label: ATTRIBUTE_TYPE_META.free_text.pluralLabel },
    { value: 'options', label: ATTRIBUTE_TYPE_META.options.pluralLabel },
    { value: 'numeric', label: ATTRIBUTE_TYPE_META.numeric.pluralLabel },
    { value: 'boolean', label: ATTRIBUTE_TYPE_META.boolean.pluralLabel }
  ];

  const handleTypeTabUpdate = ( value: string | number ) => {
    if ( value === 'all' || value === 'options' || value === 'free_text' || value === 'numeric' || value === 'boolean' ) {
      emit( 'update:activeType', value );
    }
  };
</script>
