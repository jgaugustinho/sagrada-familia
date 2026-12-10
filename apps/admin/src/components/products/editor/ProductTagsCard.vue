<template>
  <Card id="section-tags" class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
    <div class="flex items-center justify-between gap-2 bg-dark text-background px-5 py-3.5" :class="isOpen ? 'border-b border-gold-light/25' : ''">
      <button type="button" class="flex flex-1 items-center gap-3 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg" :aria-expanded="isOpen" @click="isOpen = !isOpen">
        <span class="size-8 rounded-xl bg-gold-bright/15 border border-gold-bright/35 text-gold-bright flex items-center justify-center shrink-0" aria-hidden="true">
          <Tags class="size-4" />
        </span>

        <CardTitle class="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-snug text-background truncate">
          Tags
        </CardTitle>
      </button>

      <div class="flex items-center gap-2 shrink-0">
        <button type="button" class="text-xs font-semibold text-gold-bright hover:text-background transition-colors cursor-pointer" v-if="tagIds.length > 0" @click="emit( 'update:tagIds', [] )">
          Limpar
        </button>

        <Badge variant="outline" class="rounded-full border-gold-bright/35 bg-background/10 px-2.5 py-0.5 text-[11px] font-semibold text-background tabular-nums">
          {{ tagIds.length }}
        </Badge>

        <button type="button" aria-label="Alternar seção de tags" class="inline-flex items-center justify-center size-7 rounded-lg text-background/75 hover:text-gold-bright hover:bg-background/15 transition-colors cursor-pointer" :aria-expanded="isOpen" @click="isOpen = !isOpen">
          <ChevronDown class="size-4 transition-transform duration-200 motion-reduce:transition-none" aria-hidden="true" :class="isOpen ? 'rotate-180 text-gold-bright' : ''" />
        </button>
      </div>
    </div>

    <CardContent class="p-5 space-y-3.5" v-if="isOpen">
      <!-- Selected Tags Chips -->
      <div class="flex flex-wrap gap-1.5" v-if="selectedTags.length > 0">
        <span class="inline-flex items-center gap-1.5 rounded-full border border-gold-light/60 bg-surface/75 px-2.5 py-1 text-xs font-medium text-foreground" v-for="tag in selectedTags" :key="tag.id">
          <span>{{ tag.name }}</span>

          <button type="button" class="text-muted-foreground hover:text-destructive transition-colors cursor-pointer" :aria-label="`Remover tag ${ tag.name }`" @click="removeTag( tag.id )">
            <X class="size-3" aria-hidden="true" />
          </button>
        </span>
      </div>

      <p class="text-xs text-muted-foreground" v-else>
        Use tags para devoções (ex.: São Bento), sacramentos (ex.: Batismo) ou sazonalidade (ex.: Natal).
      </p>

      <!-- Tag Search Autocomplete (Portal Popover) -->
      <Popover :open="isDropdownOpen" @update:open="isDropdownOpen = $event">
        <PopoverAnchor :as-child="true">
          <div ref="anchorRef">
            <InputGroup class="h-10">
              <InputGroupAddon align="inline-start">
                <Tag class="size-3.5" aria-hidden="true" />
              </InputGroupAddon>

              <InputGroupInput type="text" aria-label="Buscar tag" placeholder="Buscar tag (ex.: Natal, São José)..." class="text-xs sm:text-sm" :model-value="query" @update:model-value="handleQueryInput" @focus="openDropdown" @click="openDropdown" @keydown.enter.prevent="handleEnterKey" @keydown.escape="isDropdownOpen = false" />

              <InputGroupAddon align="inline-end" v-if="query.trim().length > 0">
                <InputGroupButton aria-label="Limpar texto da tag" @click="query = ''">
                  <X class="size-3.5" aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </div>
        </PopoverAnchor>

        <PopoverContent position-strategy="fixed" align="start" class="!w-[var(--reka-popover-trigger-width)] max-h-64 overflow-y-auto p-1.5 space-y-1.5" :disable-animation="true" :side-offset="6" :collision-padding="16" @open-auto-focus.prevent @close-auto-focus.prevent @interact-outside="handleInteractOutside">
          <!-- Grouped Suggestions -->
          <template v-for="group in groupedSuggestions" :key="group.group">
            <div class="space-y-0.5">
              <p class="px-2 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {{ group.label }}
              </p>

              <button type="button" class="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-foreground hover:bg-surface/80 transition-colors cursor-pointer" v-for="tag in group.items" :key="tag.id" @click="selectTag( tag.id )">
                <span class="truncate">{{ tag.name }}</span>
                <Plus class="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
              </button>
            </div>
          </template>

          <div class="px-2.5 py-2 text-center space-y-1.5" v-if="groupedSuggestions.length === 0">
            <p class="text-xs text-muted-foreground">
              {{ query.trim() ? 'Nenhuma tag disponível corresponde à busca.' : 'Todas as tags cadastradas já foram adicionadas.' }}
            </p>

            <RouterLink class="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:text-primary transition-colors" :to="{ name: 'tags' }">
              <span>Gerenciar tags no catálogo</span>
              <ExternalLink class="size-3" aria-hidden="true" />
            </RouterLink>
          </div>
        </PopoverContent>
      </Popover>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { ChevronDown, ExternalLink, Plus, Tag, Tags, X } from '@lucide/vue';
  import { RouterLink } from 'vue-router';
  import { matchesCatalogSearch, type TagDto } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Card, CardContent, CardTitle } from '@sagrada-familia/ui/card';
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
  import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
  import { usePersistedState } from '@/composables/usePersistedState';
  import { findExactCatalogItem } from '@/lib/product-editor';
  import { TAG_GROUP_OPTIONS } from '@/lib/tag-groups';

  const props = defineProps<{
    availableTags: TagDto[];
    tagIds: number[];
  }>();

  const emit = defineEmits<{
    'update:tagIds': [ tagIds: number[] ];
  }>();

  const isOpen = usePersistedState<boolean>( 'sf_admin_card_tags_open', true );
  const anchorRef = ref<HTMLElement | null>( null );
  const query = ref<string>( '' );
  const isDropdownOpen = ref<boolean>( false );

  const tagById = computed<Map<number, TagDto>>( () => {
    return new Map( props.availableTags.map( ( tag ) => [ tag.id, tag ] ) );
  } );

  const selectedTags = computed<TagDto[]>( () => {
    return props.tagIds
      .map( ( id ) => tagById.value.get( id ) )
      .filter( ( tag ): tag is TagDto => tag !== undefined );
  } );

  const availableSuggestions = computed<TagDto[]>( () => {
    const selectedSet = new Set( props.tagIds );
    const trimmedQuery = query.value.trim();

    return props.availableTags.filter( ( tag ) => {
      if ( selectedSet.has( tag.id ) ) {
        return false;
      }

      if ( !trimmedQuery ) {
        return true;
      }

      return matchesCatalogSearch( tag.name, trimmedQuery )
        || tag.aliases.some( ( alias ) => matchesCatalogSearch( alias, trimmedQuery ) );
    } );
  } );

  const groupedSuggestions = computed( () => {
    return TAG_GROUP_OPTIONS
      .map( ( groupMeta ) => ( {
        group: groupMeta.value,
        label: groupMeta.label,
        items: availableSuggestions.value.filter( ( item ) => item.group === groupMeta.value )
      } ) )
      .filter( ( entry ) => entry.items.length > 0 );
  } );

  const exactExistingMatch = computed<TagDto | undefined>( () => {
    return findExactCatalogItem( props.availableTags, query.value );
  } );

  const openDropdown = () => {
    if ( !isDropdownOpen.value ) {
      isDropdownOpen.value = true;
    }
  };

  const handleQueryInput = ( value: string ) => {
    query.value = value;
    openDropdown();
  };

  const selectTag = ( tagId: number ) => {
    if ( !props.tagIds.includes( tagId ) ) {
      emit( 'update:tagIds', [ ...props.tagIds, tagId ] );
    }

    query.value = '';
    isDropdownOpen.value = false;
  };

  const removeTag = ( tagId: number ) => {
    emit( 'update:tagIds', props.tagIds.filter( ( id ) => id !== tagId ) );
  };

  const handleEnterKey = () => {
    if ( exactExistingMatch.value && !props.tagIds.includes( exactExistingMatch.value.id ) ) {
      selectTag( exactExistingMatch.value.id );
    }
  };

  const handleInteractOutside = ( event: Event ) => {
    const target = event.target as Node | null;
    if ( target && anchorRef.value?.contains( target ) ) {
      event.preventDefault();
    }
  };
</script>
