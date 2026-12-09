<template>
  <div class="border-b border-gold-light/25 px-4 py-3.5 sm:px-6">
    <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
      <!-- Group Filter Tabs with Live Counts -->
      <Tabs class="w-full lg:w-auto shrink-0" :model-value="activeGroup" @update:model-value="handleGroupTabUpdate">
        <TabsList class="w-full sm:w-auto min-h-9 overflow-x-auto overflow-y-hidden justify-start p-1">
          <TabsTrigger class="h-7 px-2.5 py-0.5 text-xs shrink-0" v-for="tab in groupTabs" :key="tab.value" :value="tab.value">
            <span>{{ tab.label }}</span>
            <span class="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-[10px] font-semibold leading-none tabular-nums transition-colors" :class="activeGroup === tab.value ? 'bg-primary/15 text-gold-dark' : 'bg-background text-muted-foreground'">
              {{ groupCounts[ tab.value ] }}
            </span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <!-- Live Search Input -->
      <InputGroup class="w-full lg:w-[270px] xl:w-[280px] shrink-0">
        <InputGroupAddon align="inline-start">
          <Search class="size-4" aria-hidden="true" />
        </InputGroupAddon>

        <InputGroupInput type="search" aria-label="Buscar por nome ou slug" placeholder="Buscar por nome ou slug..." v-model="searchQuery" />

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
  import type { TagGroupFilter } from '@/composables/useTagsPage';
  import { TAG_GROUP_META } from '@/lib/tag-groups';

  defineProps<{
    activeGroup: TagGroupFilter;
    groupCounts: Record<TagGroupFilter, number>;
  }>();

  const emit = defineEmits<{
    'update:activeGroup': [ value: TagGroupFilter ];
  }>();

  const searchQuery = defineModel<string>( 'searchQuery', { required: true } );

  const groupTabs: { value: TagGroupFilter; label: string }[] = [
    { value: 'all', label: 'Todas' },
    { value: 'devotion', label: TAG_GROUP_META.devotion.label },
    { value: 'sacrament', label: TAG_GROUP_META.sacrament.label },
    { value: 'seasonal', label: TAG_GROUP_META.seasonal.label }
  ];

  const handleGroupTabUpdate = ( value: string | number ) => {
    if ( value === 'all' || value === 'devotion' || value === 'sacrament' || value === 'seasonal' ) {
      emit( 'update:activeGroup', value );
    }
  };
</script>
