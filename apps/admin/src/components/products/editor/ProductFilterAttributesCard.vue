<template>
  <Card id="section-attributes" class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
    <CardHeader class="flex flex-row items-center justify-between gap-3 border-b border-gold-light/25 bg-dark text-background px-5 py-3.5">
      <div class="flex items-center gap-3 min-w-0">
        <span class="size-8 rounded-xl bg-gold-bright/15 border border-gold-bright/35 text-gold-bright flex items-center justify-center shrink-0" aria-hidden="true">
          <SlidersHorizontal class="size-4" />
        </span>

        <CardTitle class="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-snug text-background truncate">
          Atributos de Filtro
        </CardTitle>
      </div>

      <Badge variant="outline" class="rounded-full border-gold-bright/35 bg-background/10 px-2.5 py-0.5 text-[11px] font-semibold text-background tabular-nums">
        {{ filterAttributes.length }}
      </Badge>
    </CardHeader>

    <CardContent class="p-5 space-y-4">
      <!-- Add / Create Filter Attribute Autocomplete (Portal Popover) -->
      <Popover :open="isAttrDropdownOpen" @update:open="isAttrDropdownOpen = $event">
        <PopoverAnchor :as-child="true">
          <div ref="attrAnchorRef">
            <InputGroup class="h-10">
              <InputGroupAddon align="inline-start">
                <SlidersHorizontal class="size-3.5" aria-hidden="true" />
              </InputGroupAddon>

              <InputGroupInput type="text" aria-label="Adicionar ou criar atributo de filtro" placeholder="Adicionar ou criar atributo (ex.: Material)..." class="text-xs sm:text-sm" :model-value="attrQuery" @update:model-value="handleAttrQueryInput" @focus="openAttributeDropdown" @click="openAttributeDropdown" @keydown.enter.prevent="handleAttrEnter" @keydown.escape="isAttrDropdownOpen = false" />

              <InputGroupAddon align="inline-end" v-if="attrQuery.trim().length > 0">
                <InputGroupButton aria-label="Limpar busca de atributo" @click="attrQuery = ''">
                  <X class="size-3.5" aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </div>
        </PopoverAnchor>

        <PopoverContent position-strategy="fixed" align="start" class="!w-[var(--reka-popover-trigger-width)] max-h-60 overflow-y-auto p-1.5 space-y-1" :disable-animation="true" :side-offset="6" :collision-padding="16" @open-auto-focus.prevent @close-auto-focus.prevent @interact-outside="handleAttrInteractOutside">
          <button type="button" class="w-full flex items-center gap-2 rounded-lg bg-primary/10 px-2.5 py-2 text-left text-xs font-semibold text-gold-dark hover:bg-primary/20 transition-colors cursor-pointer" v-if="canCreateInlineAttribute" @click="handleCreateInlineAttribute">
            <Plus class="size-3.5 shrink-0" aria-hidden="true" />
            <span class="truncate">Criar atributo "{{ attrQuery.trim() }}"</span>
          </button>

          <button type="button" class="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors" v-for="attr in filteredCatalogAttributes" :key="attr.id" :disabled="isUsedInVariants( attr.id )" :class="isUsedInVariants( attr.id ) ? 'opacity-55 cursor-not-allowed text-muted-foreground' : isAssignedFilter( attr.id ) ? 'bg-surface/65 font-semibold text-gold-dark cursor-pointer' : 'text-foreground hover:bg-surface/80 cursor-pointer'" @click="toggleAttributeAssignment( attr.id )">
            <span class="truncate">{{ attr.name }}</span>

            <Badge variant="outline" class="rounded-full px-1.5 py-0 text-[9px] font-semibold" v-if="isUsedInVariants( attr.id )">
              Em variações
            </Badge>

            <Check class="size-3.5 text-gold-dark shrink-0" aria-hidden="true" v-else-if="isAssignedFilter( attr.id )" />
            <Plus class="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" v-else />
          </button>

          <p class="px-2.5 py-2 text-xs text-muted-foreground text-center" v-if="!canCreateInlineAttribute && filteredCatalogAttributes.length === 0">
            Nenhum atributo encontrado.
          </p>
        </PopoverContent>
      </Popover>

      <!-- Assigned Filter Attributes & Values -->
      <div class="space-y-3" v-if="assignedEntries.length > 0">
        <div class="rounded-xl border border-gold-light/35 bg-background/85 p-3.5 space-y-2.5" v-for="entry in assignedEntries" :key="entry.attribute.id">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold uppercase tracking-[0.12em] text-gold-dark">
              {{ entry.attribute.name }}
            </span>

            <button type="button" class="inline-flex items-center justify-center size-6 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer" :aria-label="`Remover atributo ${ entry.attribute.name }`" @click="removeAttributeAssignment( entry.attribute.id )">
              <Trash2 class="size-3.5" aria-hidden="true" />
            </button>
          </div>

          <!-- Selected Values Pills -->
          <div class="flex flex-wrap gap-1.5" v-if="entry.selectedValues.length > 0">
            <span class="inline-flex items-center gap-1.5 rounded-full border border-gold-light/60 bg-surface/75 px-2.5 py-0.5 text-xs font-medium text-foreground" v-for="val in entry.selectedValues" :key="val.id">
              <span class="size-2.5 rounded-full border border-black/15 shrink-0" aria-hidden="true" v-if="val.swatchHex" :style="{ backgroundColor: val.swatchHex }" />
              <span>{{ val.label }}</span>

              <button type="button" class="text-muted-foreground hover:text-destructive transition-colors cursor-pointer" :aria-label="`Remover valor ${ val.label }`" @click="removeValueFromAttribute( entry.attribute.id, val.id )">
                <X class="size-3" aria-hidden="true" />
              </button>
            </span>
          </div>

          <!-- Value Autocomplete + Inline Creator (Portal Popover) -->
          <Popover :open="openValueAttributeId === entry.attribute.id" @update:open="handleValuePopoverOpenChange( entry.attribute.id, $event )">
            <PopoverAnchor :as-child="true">
              <div :ref="( el ) => setValueAnchorRef( entry.attribute.id, el )">
                <Input type="text" placeholder="Buscar ou criar valor..." class="h-8 rounded-lg border-gold-light/45 bg-card text-xs" :aria-label="`Adicionar valor para ${ entry.attribute.name }`" :model-value="valueQueries[ entry.attribute.id ] ?? ''" @update:model-value="handleValueQueryInput( entry.attribute.id, $event )" @focus="openValueDropdown( entry.attribute.id )" @click="openValueDropdown( entry.attribute.id )" @keydown.enter.prevent="handleValueEnter( entry.attribute )" @keydown.escape="openValueAttributeId = null" />
              </div>
            </PopoverAnchor>

            <PopoverContent position-strategy="fixed" align="start" class="!w-[var(--reka-popover-trigger-width)] max-h-48 overflow-y-auto p-1.5 space-y-0.5" :disable-animation="true" :side-offset="6" :collision-padding="16" @open-auto-focus.prevent @close-auto-focus.prevent @interact-outside="handleValueInteractOutside( entry.attribute.id, $event )">
              <button type="button" class="w-full flex items-center gap-2 rounded-lg bg-primary/10 px-2.5 py-1.5 text-left text-xs font-semibold text-gold-dark hover:bg-primary/20 transition-colors cursor-pointer" v-if="canCreateInlineValue( entry.attribute )" @click="handleCreateInlineValue( entry.attribute.id )">
                <Plus class="size-3 shrink-0" aria-hidden="true" />
                <span class="truncate">Criar valor "{{ ( valueQueries[ entry.attribute.id ] ?? '' ).trim() }}"</span>
              </button>

              <button type="button" class="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-foreground hover:bg-surface/80 transition-colors cursor-pointer" v-for="val in filterAvailableAttributeValues( entry.attribute, entry.assignment.valueIds, valueQueries[ entry.attribute.id ] ?? '' )" :key="val.id" @click="addValueToAttribute( entry.attribute.id, val.id )">
                <span class="flex items-center gap-2 min-w-0">
                  <span class="size-2.5 rounded-full border border-black/15 shrink-0" aria-hidden="true" v-if="val.swatchHex" :style="{ backgroundColor: val.swatchHex }" />
                  <span class="truncate">{{ val.label }}</span>
                </span>
                <Plus class="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
              </button>

              <p class="px-2 py-1.5 text-[11px] text-muted-foreground text-center" v-if="!canCreateInlineValue( entry.attribute ) && filterAvailableAttributeValues( entry.attribute, entry.assignment.valueIds, valueQueries[ entry.attribute.id ] ?? '' ).length === 0">
                Todos os valores já foram selecionados.
              </p>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      <p class="text-xs text-muted-foreground leading-relaxed" v-else>
        Opcional. Adicione especificações como Material, Aroma ou Kit para enriquecer os filtros da loja.
      </p>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
  import { computed, reactive, ref } from 'vue';
  import { Check, Plus, SlidersHorizontal, Trash2, X } from '@lucide/vue';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Card, CardContent, CardHeader, CardTitle } from '@sagrada-familia/ui/card';
  import { Input } from '@sagrada-familia/ui/input';
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
  import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
  import { useCatalogStore } from '@/composables/useCatalogStore';
  import { filterAvailableAttributeValues, filterCatalogAttributes, findExactAttributeValue, findExactCatalogAttribute, resolveAssignedAttributes, type CatalogAttribute } from '@/data/catalog-taxonomy';
  import type { ProductAttributeAssignment } from '@/data/products';

  const props = defineProps<{
    filterAttributes: ProductAttributeAssignment[];
    variantAttributeIds: string[];
  }>();

  const emit = defineEmits<{
    'update:filterAttributes': [ assignments: ProductAttributeAssignment[] ];
  }>();

  const { attributes, getAttributeById, createAttribute, addAttributeValue } = useCatalogStore();

  const attrAnchorRef = ref<HTMLElement | null>( null );
  const valueAnchorRefs = new Map<string, HTMLElement>();
  const attrQuery = ref<string>( '' );
  const isAttrDropdownOpen = ref<boolean>( false );
  const openValueAttributeId = ref<string | null>( null );
  const valueQueries = reactive<Record<string, string>>( {} );

  const setValueAnchorRef = ( attributeId: string, el: unknown ) => {
    if ( el instanceof HTMLElement ) {
      valueAnchorRefs.set( attributeId, el );
    } else {
      valueAnchorRefs.delete( attributeId );
    }
  };

  const isAssignedFilter = ( attributeId: string ): boolean => {
    return props.filterAttributes.some( ( item ) => item.attributeId === attributeId );
  };

  const isUsedInVariants = ( attributeId: string ): boolean => {
    return props.variantAttributeIds.includes( attributeId );
  };

  const filteredCatalogAttributes = computed<CatalogAttribute[]>( () => {
    return filterCatalogAttributes( attributes.value, attrQuery.value );
  } );

  const exactExistingAttr = computed<CatalogAttribute | undefined>( () => {
    return findExactCatalogAttribute( attributes.value, attrQuery.value );
  } );

  const canCreateInlineAttribute = computed<boolean>( () => {
    return attrQuery.value.trim().length > 0 && !exactExistingAttr.value;
  } );

  const assignedEntries = computed( () => {
    return resolveAssignedAttributes( props.filterAttributes, getAttributeById );
  } );

  const openAttributeDropdown = () => {
    openValueAttributeId.value = null;
    isAttrDropdownOpen.value = true;
  };

  const handleAttrQueryInput = ( value: string | number ) => {
    attrQuery.value = String( value );
    openAttributeDropdown();
  };

  const openValueDropdown = ( attributeId: string ) => {
    isAttrDropdownOpen.value = false;
    openValueAttributeId.value = attributeId;
  };

  const handleValueQueryInput = ( attributeId: string, value: string | number ) => {
    valueQueries[ attributeId ] = String( value );
    openValueDropdown( attributeId );
  };

  const handleValuePopoverOpenChange = ( attributeId: string, nextOpen: boolean ) => {
    if ( nextOpen ) {
      openValueDropdown( attributeId );
    } else if ( openValueAttributeId.value === attributeId ) {
      openValueAttributeId.value = null;
    }
  };

  const addAttributeAssignment = ( attributeId: string ) => {
    if ( isUsedInVariants( attributeId ) ) {
      return;
    }

    if ( !isAssignedFilter( attributeId ) ) {
      emit( 'update:filterAttributes', [ ...props.filterAttributes, { attributeId, valueIds: [] } ] );
    }

    attrQuery.value = '';
    isAttrDropdownOpen.value = false;
    openValueAttributeId.value = attributeId;
  };

  const removeAttributeAssignment = ( attributeId: string ) => {
    emit( 'update:filterAttributes', props.filterAttributes.filter( ( item ) => item.attributeId !== attributeId ) );
  };

  const toggleAttributeAssignment = ( attributeId: string ) => {
    if ( isUsedInVariants( attributeId ) ) {
      return;
    }

    if ( isAssignedFilter( attributeId ) ) {
      removeAttributeAssignment( attributeId );
      isAttrDropdownOpen.value = false;
      return;
    }

    addAttributeAssignment( attributeId );
  };

  const handleCreateInlineAttribute = () => {
    const trimmed = attrQuery.value.trim();
    if ( !trimmed ) {
      return;
    }

    const created = createAttribute( trimmed );
    addAttributeAssignment( created.id );
  };

  const handleAttrEnter = () => {
    if ( canCreateInlineAttribute.value ) {
      handleCreateInlineAttribute();
      return;
    }

    if ( exactExistingAttr.value && !isUsedInVariants( exactExistingAttr.value.id ) ) {
      addAttributeAssignment( exactExistingAttr.value.id );
    }
  };

  const canCreateInlineValue = ( attribute: CatalogAttribute ): boolean => {
    const raw = ( valueQueries[ attribute.id ] ?? '' ).trim();
    return raw.length > 0 && !findExactAttributeValue( attribute, raw );
  };

  const addValueToAttribute = ( attributeId: string, valueId: string ) => {
    emit(
      'update:filterAttributes',
      props.filterAttributes.map( ( item ) => {
        if ( item.attributeId !== attributeId || item.valueIds.includes( valueId ) ) {
          return item;
        }

        return {
          ...item,
          valueIds: [ ...item.valueIds, valueId ]
        };
      } )
    );

    valueQueries[ attributeId ] = '';
    openValueAttributeId.value = null;
  };

  const removeValueFromAttribute = ( attributeId: string, valueId: string ) => {
    emit(
      'update:filterAttributes',
      props.filterAttributes.map( ( item ) => (
        item.attributeId === attributeId
          ? { ...item, valueIds: item.valueIds.filter( ( id ) => id !== valueId ) }
          : item
      ) )
    );
  };

  const handleCreateInlineValue = ( attributeId: string ) => {
    const raw = ( valueQueries[ attributeId ] ?? '' ).trim();
    if ( !raw ) {
      return;
    }

    const createdValue = addAttributeValue( attributeId, raw );
    if ( createdValue ) {
      addValueToAttribute( attributeId, createdValue.id );
    }
  };

  const handleValueEnter = ( attribute: CatalogAttribute ) => {
    if ( canCreateInlineValue( attribute ) ) {
      handleCreateInlineValue( attribute.id );
      return;
    }

    const existing = findExactAttributeValue( attribute, valueQueries[ attribute.id ] ?? '' );
    if ( existing ) {
      addValueToAttribute( attribute.id, existing.id );
    }
  };

  const handleAttrInteractOutside = ( event: Event ) => {
    const target = event.target as Node | null;
    if ( target && attrAnchorRef.value?.contains( target ) ) {
      event.preventDefault();
    }
  };

  const handleValueInteractOutside = ( attributeId: string, event: Event ) => {
    const target = event.target as Node | null;
    if ( target && valueAnchorRefs.get( attributeId )?.contains( target ) ) {
      event.preventDefault();
    }
  };
</script>
