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
      <!-- Add Filter Attribute Autocomplete (Portal Popover) -->
      <Popover :open="isAttrDropdownOpen" @update:open="isAttrDropdownOpen = $event">
        <PopoverAnchor :as-child="true">
          <div ref="attrAnchorRef">
            <InputGroup class="h-10">
              <InputGroupAddon align="inline-start">
                <SlidersHorizontal class="size-3.5" aria-hidden="true" />
              </InputGroupAddon>

              <InputGroupInput type="text" aria-label="Adicionar atributo de filtro" placeholder="Buscar atributo (ex.: Material, Altura)..." class="text-xs sm:text-sm" :model-value="attrQuery" @update:model-value="handleAttrQueryInput" @focus="openAttributeDropdown" @click="openAttributeDropdown" @keydown.enter.prevent="handleAttrEnter" @keydown.escape="isAttrDropdownOpen = false" />

              <InputGroupAddon align="inline-end" v-if="attrQuery.trim().length > 0">
                <InputGroupButton aria-label="Limpar busca de atributo" @click="attrQuery = ''">
                  <X class="size-3.5" aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </div>
        </PopoverAnchor>

        <PopoverContent position-strategy="fixed" align="start" class="!w-[var(--reka-popover-trigger-width)] max-h-60 overflow-y-auto p-1.5 space-y-1" :disable-animation="true" :side-offset="6" :collision-padding="16" @open-auto-focus.prevent @close-auto-focus.prevent @interact-outside="handleAttrInteractOutside">
          <button type="button" class="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors" v-for="attr in filteredCatalogAttributes" :key="attr.id" :disabled="isUsedInVariants( attr.id )" :class="isUsedInVariants( attr.id ) ? 'opacity-55 cursor-not-allowed text-muted-foreground' : isAssignedFilter( attr.id ) ? 'bg-surface/65 font-semibold text-gold-dark cursor-pointer' : 'text-foreground hover:bg-surface/80 cursor-pointer'" @click="toggleAttributeAssignment( attr.id )">
            <span class="truncate">{{ attr.name }}</span>

            <span class="flex items-center gap-1.5 shrink-0">
              <Badge variant="outline" class="rounded-full px-1.5 py-0 text-[9px] font-semibold" :class="ATTRIBUTE_TYPE_META[ attr.type ].badgeClass">
                {{ ATTRIBUTE_TYPE_META[ attr.type ].label }}
              </Badge>

              <Badge variant="outline" class="rounded-full px-1.5 py-0 text-[9px] font-semibold" v-if="isUsedInVariants( attr.id )">
                Em variações
              </Badge>

              <Check class="size-3.5 text-gold-dark shrink-0" aria-hidden="true" v-else-if="isAssignedFilter( attr.id )" />
              <Plus class="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" v-else />
            </span>
          </button>

          <div class="px-2.5 py-2 text-center space-y-1.5" v-if="filteredCatalogAttributes.length === 0">
            <p class="text-xs text-muted-foreground">
              Nenhum atributo encontrado.
            </p>

            <RouterLink class="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:text-primary transition-colors" :to="{ name: 'attributes' }">
              <span>Gerenciar atributos</span>
              <ExternalLink class="size-3" aria-hidden="true" />
            </RouterLink>
          </div>
        </PopoverContent>
      </Popover>

      <!-- Assigned Filter Attributes & Type-Aware Value Inputs -->
      <div class="space-y-3" v-if="assignedEntries.length > 0">
        <div class="rounded-xl border border-gold-light/35 bg-background/85 p-3.5 space-y-2.5" v-for="entry in assignedEntries" :key="entry.attribute.id">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-xs font-semibold uppercase tracking-[0.12em] text-gold-dark truncate">
                {{ entry.attribute.name }}
              </span>

              <Badge variant="outline" class="rounded-full px-1.5 py-0 text-[9px] font-semibold shrink-0" :class="ATTRIBUTE_TYPE_META[ entry.attribute.type ].badgeClass">
                {{ ATTRIBUTE_TYPE_META[ entry.attribute.type ].label }}
              </Badge>
            </div>

            <button type="button" class="inline-flex items-center justify-center size-6 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer shrink-0" :aria-label="`Remover atributo ${ entry.attribute.name }`" @click="removeAttributeAssignment( entry.attribute.id )">
              <Trash2 class="size-3.5" aria-hidden="true" />
            </button>
          </div>

          <!-- Type: options -->
          <template v-if="entry.attribute.type === 'options'">
            <div class="flex flex-wrap gap-1.5" v-if="entry.assignment.textValues.length > 0">
              <span class="inline-flex items-center gap-1.5 rounded-full border border-gold-light/60 bg-surface/75 px-2.5 py-0.5 text-xs font-medium text-foreground" v-for="val in entry.assignment.textValues" :key="val">
                <span>{{ val }}</span>

                <button type="button" class="text-muted-foreground hover:text-destructive transition-colors cursor-pointer" :aria-label="`Remover valor ${ val }`" @click="removeOptionValue( entry.attribute.id, val )">
                  <X class="size-3" aria-hidden="true" />
                </button>
              </span>
            </div>

            <Popover :open="openValueAttributeId === entry.attribute.id" @update:open="handleValuePopoverOpenChange( entry.attribute.id, $event )">
              <PopoverAnchor :as-child="true">
                <div :ref="( el ) => setValueAnchorRef( entry.attribute.id, el )">
                  <Input type="text" placeholder="Buscar opção..." class="h-8 rounded-lg border-gold-light/45 bg-card text-xs" :aria-label="`Adicionar opção para ${ entry.attribute.name }`" :model-value="valueQueries[ entry.attribute.id ] ?? ''" @update:model-value="handleValueQueryInput( entry.attribute.id, $event )" @focus="openValueDropdown( entry.attribute.id )" @click="openValueDropdown( entry.attribute.id )" @keydown.enter.prevent="handleOptionEnter( entry.attribute )" @keydown.escape="openValueAttributeId = null" />
                </div>
              </PopoverAnchor>

              <PopoverContent position-strategy="fixed" align="start" class="!w-[var(--reka-popover-trigger-width)] max-h-48 overflow-y-auto p-1.5 space-y-0.5" :disable-animation="true" :side-offset="6" :collision-padding="16" @open-auto-focus.prevent @close-auto-focus.prevent @interact-outside="handleValueInteractOutside( entry.attribute.id, $event )">
                <button type="button" class="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-foreground hover:bg-surface/80 transition-colors cursor-pointer" v-for="val in getFilteredOptions( entry.attribute, entry.assignment.textValues )" :key="val" @click="addOptionValue( entry.attribute.id, val )">
                  <span class="truncate">{{ val }}</span>
                  <Plus class="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
                </button>

                <p class="px-2 py-1.5 text-[11px] text-muted-foreground text-center" v-if="getFilteredOptions( entry.attribute, entry.assignment.textValues ).length === 0">
                  {{ ( valueQueries[ entry.attribute.id ] ?? '' ).trim() ? 'Nenhuma opção disponível corresponde à busca.' : 'Todas as opções já foram selecionadas.' }}
                </p>
              </PopoverContent>
            </Popover>
          </template>

          <!-- Type: free_text -->
          <template v-else-if="entry.attribute.type === 'free_text'">
            <Input type="text" placeholder="Digite o valor..." class="h-8 rounded-lg border-gold-light/45 bg-card text-xs" :aria-label="`Valor para ${ entry.attribute.name }`" :model-value="entry.assignment.textValue" @update:model-value="updateTextValue( entry.attribute.id, $event )" />
          </template>

          <!-- Type: numeric -->
          <template v-else-if="entry.attribute.type === 'numeric'">
            <InputGroup class="h-8">
              <InputGroupInput type="number" step="any" inputmode="decimal" placeholder="Informe o valor numérico" class="tabular-nums text-xs" :aria-label="`Valor numérico para ${ entry.attribute.name }`" :model-value="entry.assignment.numericValue === null ? '' : String( entry.assignment.numericValue )" @update:model-value="updateNumericValue( entry.attribute.id, $event )" />

              <InputGroupAddon align="inline-end" v-if="entry.attribute.unit || entry.assignment.numericValue !== null">
                <InputGroupText class="text-[11px]" v-if="entry.attribute.unit">
                  {{ entry.attribute.unit }}
                </InputGroupText>

                <InputGroupButton v-if="entry.assignment.numericValue !== null" :aria-label="`Limpar valor de ${ entry.attribute.name }`" @click="clearNumericValue( entry.attribute.id )">
                  <X class="size-3" aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </template>

          <!-- Type: boolean -->
          <template v-else>
            <div class="flex items-center gap-1.5">
              <button type="button" class="flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer" :aria-pressed="entry.assignment.booleanValue === true" :class="entry.assignment.booleanValue === true ? 'border-primary bg-surface text-gold-dark shadow-warm-sm' : 'border-gold-light/45 bg-card text-muted-foreground hover:text-foreground'" @click="updateBooleanValue( entry.attribute.id, entry.assignment.booleanValue === true ? null : true )">
                {{ entry.attribute.values[ 0 ] ?? 'Sim' }}
              </button>

              <button type="button" class="flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer" :aria-pressed="entry.assignment.booleanValue === false" :class="entry.assignment.booleanValue === false ? 'border-primary bg-surface text-gold-dark shadow-warm-sm' : 'border-gold-light/45 bg-card text-muted-foreground hover:text-foreground'" @click="updateBooleanValue( entry.attribute.id, entry.assignment.booleanValue === false ? null : false )">
                {{ entry.attribute.values[ 1 ] ?? 'Não' }}
              </button>
            </div>
          </template>
        </div>
      </div>

      <p class="text-xs text-muted-foreground leading-relaxed" v-else>
        Opcional. Adicione especificações como Material, Altura ou Aroma para enriquecer os filtros da loja.
      </p>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
  import { computed, reactive, ref } from 'vue';
  import { Check, ExternalLink, Plus, SlidersHorizontal, Trash2, X } from '@lucide/vue';
  import { RouterLink } from 'vue-router';
  import { normalizeBasicSearchText, type AttributeDto } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Card, CardContent, CardHeader, CardTitle } from '@sagrada-familia/ui/card';
  import { Input } from '@sagrada-familia/ui/input';
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
  import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
  import { ATTRIBUTE_TYPE_META } from '@/lib/attribute-types';
  import { createEmptyAttributeAssignment, findExactCatalogItem, type ProductEditorAttributeAssignment } from '@/lib/product-editor';

  const props = defineProps<{
    availableAttributes: AttributeDto[];
    filterAttributes: ProductEditorAttributeAssignment[];
    variantAttributeId: number | null;
  }>();

  const emit = defineEmits<{
    'update:filterAttributes': [ assignments: ProductEditorAttributeAssignment[] ];
  }>();

  const attrAnchorRef = ref<HTMLElement | null>( null );
  const valueAnchorRefs = new Map<number, HTMLElement>();
  const attrQuery = ref<string>( '' );
  const isAttrDropdownOpen = ref<boolean>( false );
  const openValueAttributeId = ref<number | null>( null );
  const valueQueries = reactive<Record<number, string>>( {} );

  const setValueAnchorRef = ( attributeId: number, el: unknown ) => {
    if ( el instanceof HTMLElement ) {
      valueAnchorRefs.set( attributeId, el );
    } else {
      valueAnchorRefs.delete( attributeId );
    }
  };

  const attributeById = computed<Map<number, AttributeDto>>( () => {
    return new Map( props.availableAttributes.map( ( attr ) => [ attr.id, attr ] ) );
  } );

  const isAssignedFilter = ( attributeId: number ): boolean => {
    return props.filterAttributes.some( ( item ) => item.attributeId === attributeId );
  };

  const isUsedInVariants = ( attributeId: number ): boolean => {
    return props.variantAttributeId === attributeId;
  };

  const filteredCatalogAttributes = computed<AttributeDto[]>( () => {
    const needle = normalizeBasicSearchText( attrQuery.value );
    return props.availableAttributes.filter( ( attr ) => !needle || normalizeBasicSearchText( attr.name ).includes( needle ) );
  } );

  const exactExistingAttr = computed<AttributeDto | undefined>( () => {
    return findExactCatalogItem( props.availableAttributes, attrQuery.value );
  } );

  const assignedEntries = computed( () => {
    return props.filterAttributes
      .map( ( assignment ) => {
        const attribute = attributeById.value.get( assignment.attributeId );
        if ( !attribute ) {
          return null;
        }
        return { assignment, attribute };
      } )
      .filter( ( item ): item is { assignment: ProductEditorAttributeAssignment; attribute: AttributeDto } => item !== null );
  } );

  const openAttributeDropdown = () => {
    openValueAttributeId.value = null;
    isAttrDropdownOpen.value = true;
  };

  const handleAttrQueryInput = ( value: string ) => {
    attrQuery.value = value;
    openAttributeDropdown();
  };

  const openValueDropdown = ( attributeId: number ) => {
    isAttrDropdownOpen.value = false;
    openValueAttributeId.value = attributeId;
  };

  const handleValueQueryInput = ( attributeId: number, value: string ) => {
    valueQueries[ attributeId ] = value;
    openValueDropdown( attributeId );
  };

  const handleValuePopoverOpenChange = ( attributeId: number, nextOpen: boolean ) => {
    if ( nextOpen ) {
      openValueDropdown( attributeId );
    } else if ( openValueAttributeId.value === attributeId ) {
      openValueAttributeId.value = null;
    }
  };

  const addAttributeAssignment = ( attributeId: number ) => {
    if ( isUsedInVariants( attributeId ) ) {
      return;
    }

    const attr = attributeById.value.get( attributeId );
    if ( !attr ) {
      return;
    }

    if ( !isAssignedFilter( attributeId ) ) {
      emit( 'update:filterAttributes', [ ...props.filterAttributes, createEmptyAttributeAssignment( attr ) ] );
    }

    attrQuery.value = '';
    isAttrDropdownOpen.value = false;
    if ( attr.type === 'options' ) {
      openValueAttributeId.value = attributeId;
    }
  };

  const removeAttributeAssignment = ( attributeId: number ) => {
    emit( 'update:filterAttributes', props.filterAttributes.filter( ( item ) => item.attributeId !== attributeId ) );
  };

  const toggleAttributeAssignment = ( attributeId: number ) => {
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

  const handleAttrEnter = () => {
    if ( exactExistingAttr.value && !isUsedInVariants( exactExistingAttr.value.id ) ) {
      addAttributeAssignment( exactExistingAttr.value.id );
    }
  };

  const patchAssignment = ( attributeId: number, patch: Partial<ProductEditorAttributeAssignment> ) => {
    emit(
      'update:filterAttributes',
      props.filterAttributes.map( ( item ) => (
        item.attributeId === attributeId ? { ...item, ...patch } : item
      ) )
    );
  };

  const getFilteredOptions = ( attribute: AttributeDto, selectedValues: string[] ): string[] => {
    const selectedSet = new Set( selectedValues );
    const needle = normalizeBasicSearchText( valueQueries[ attribute.id ] ?? '' );

    return attribute.values.filter( ( val ) => {
      if ( selectedSet.has( val ) ) {
        return false;
      }
      return !needle || normalizeBasicSearchText( val ).includes( needle );
    } );
  };

  const addOptionValue = ( attributeId: number, value: string ) => {
    const current = props.filterAttributes.find( ( item ) => item.attributeId === attributeId );
    if ( !current || current.textValues.includes( value ) ) {
      return;
    }

    patchAssignment( attributeId, { textValues: [ ...current.textValues, value ] } );
    valueQueries[ attributeId ] = '';
    openValueAttributeId.value = null;
  };

  const removeOptionValue = ( attributeId: number, value: string ) => {
    const current = props.filterAttributes.find( ( item ) => item.attributeId === attributeId );
    if ( !current ) {
      return;
    }

    patchAssignment( attributeId, { textValues: current.textValues.filter( ( item ) => item !== value ) } );
  };

  const handleOptionEnter = ( attribute: AttributeDto ) => {
    const raw = ( valueQueries[ attribute.id ] ?? '' ).trim();
    if ( !raw ) {
      return;
    }

    const normalized = normalizeBasicSearchText( raw );
    const exact = attribute.values.find( ( val ) => normalizeBasicSearchText( val ) === normalized );
    if ( exact ) {
      addOptionValue( attribute.id, exact );
    }
  };

  const updateTextValue = ( attributeId: number, value: string ) => {
    patchAssignment( attributeId, { textValue: value } );
  };

  const updateNumericValue = ( attributeId: number, raw: string ) => {
    if ( raw.trim().length === 0 ) {
      patchAssignment( attributeId, { numericValue: null } );
      return;
    }

    const parsed = Number( raw );
    if ( Number.isFinite( parsed ) ) {
      patchAssignment( attributeId, { numericValue: parsed } );
    }
  };

  const clearNumericValue = ( attributeId: number ) => {
    patchAssignment( attributeId, { numericValue: null } );
  };

  const updateBooleanValue = ( attributeId: number, value: boolean | null ) => {
    patchAssignment( attributeId, { booleanValue: value } );
  };

  const handleAttrInteractOutside = ( event: Event ) => {
    const target = event.target as Node | null;
    if ( target && attrAnchorRef.value?.contains( target ) ) {
      event.preventDefault();
    }
  };

  const handleValueInteractOutside = ( attributeId: number, event: Event ) => {
    const target = event.target as Node | null;
    if ( target && valueAnchorRefs.get( attributeId )?.contains( target ) ) {
      event.preventDefault();
    }
  };
</script>
