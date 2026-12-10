<template>
  <TooltipProvider :delay-duration="250">
    <Card class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
      <CardHeader class="flex flex-row items-center justify-between gap-3 border-b border-gold-light/25 bg-dark text-background px-5 py-3.5">
        <div class="flex items-center gap-3 min-w-0">
          <span class="size-8 rounded-xl bg-gold-bright/15 border border-gold-bright/35 text-gold-bright flex items-center justify-center shrink-0" aria-hidden="true">
            <component class="size-4" :is="mode === 'edit' ? FilePenLine : SlidersHorizontal" />
          </span>

          <CardTitle class="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-snug text-background truncate">
            {{ mode === 'edit' ? 'Editar Atributo' : 'Novo Atributo' }}
          </CardTitle>
        </div>

        <div class="flex items-center gap-2 shrink-0" v-if="mode === 'edit'">
          <Badge variant="outline" class="rounded-full border-gold-bright/40 bg-gold-bright/15 px-2 py-0 text-[10px] font-semibold text-gold-bright">
            Editando
          </Badge>

          <button type="button" class="text-xs font-semibold text-background/80 hover:text-gold-bright transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed" :disabled="isSubmitting || isAnalyzingUpdate" @click="emit( 'cancelEdit' )">
            Cancelar
          </button>
        </div>
      </CardHeader>

      <form @submit.prevent="handleFormSubmit">
        <CardContent class="p-5 space-y-4">
          <!-- Type Visual Selector Cards -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <Label class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Tipo do atributo <span class="text-destructive">*</span>
              </Label>

              <Badge variant="outline" class="rounded-full border-gold-light/55 bg-surface px-2 py-0 text-[10px] font-semibold text-muted-foreground gap-1" v-if="mode === 'edit'">
                <Lock class="size-2.5" aria-hidden="true" />
                <span>Tipo fixo</span>
              </Badge>
            </div>

            <div role="radiogroup" aria-label="Tipo do atributo" class="grid grid-cols-2 sm:grid-cols-4 gap-1.5" ref="typeGroupRef">
              <button type="button" role="radio" class="group flex flex-col items-center text-center gap-1.5 rounded-xl border px-1.5 py-2.5 transition-all duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" v-for="( option, index ) in ATTRIBUTE_TYPE_OPTIONS" :key="option.value" :tabindex="form.type === option.value ? 0 : -1" :disabled="mode === 'edit' && form.type !== option.value" :aria-checked="form.type === option.value" :class="[ mode === 'edit' ? ( form.type === option.value ? `${ option.activeCardClass } cursor-default` : 'border-gold-light/25 bg-surface/35 text-muted-foreground/55 opacity-60 cursor-not-allowed' ) : ( form.type === option.value ? `${ option.activeCardClass } cursor-pointer` : 'border-gold-light/40 bg-background/85 text-muted-foreground hover:border-gold-light hover:bg-surface/65 hover:text-foreground cursor-pointer' ) ]" @click="handleSelectType( option.value )" @keydown="handleTypeKeydown( $event, index )">
                <span class="size-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors" aria-hidden="true" :class="form.type === option.value ? option.iconWrapClass : 'border-gold-light/30 bg-surface/60 text-muted-foreground group-hover:text-foreground'">
                  <component class="size-3.5" :is="option.icon" />
                </span>

                <span class="text-xs font-semibold leading-tight">
                  {{ option.label }}
                </span>

                <span class="text-[10px] leading-tight text-muted-foreground">
                  {{ option.hint }}
                </span>
              </button>
            </div>

            <p class="text-[11px] text-muted-foreground leading-relaxed" v-if="mode === 'edit'">
              O tipo não pode ser alterado após o cadastro para preservar os valores já vinculados aos produtos.
            </p>

            <p class="text-xs font-medium text-destructive" v-if="errors.type">
              {{ errors.type }}
            </p>
          </div>

          <!-- Name -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <Label for="attribute-name" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Nome do atributo <span class="text-destructive">*</span>
              </Label>

              <span class="text-[11px] tabular-nums" :class="form.name.length >= ATTRIBUTE_NAME_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
                {{ form.name.length }}/{{ ATTRIBUTE_NAME_MAX_LENGTH }}
              </span>
            </div>

            <div ref="nameInputContainerRef">
              <Input id="attribute-name" type="text" class="h-10 rounded-xl border-gold-light/50 bg-background font-medium" :placeholder="activeTypeMeta.placeholderName" :maxlength="ATTRIBUTE_NAME_MAX_LENGTH" :class="errors.name ? 'border-destructive focus-visible:ring-destructive/30' : ''" :model-value="form.name" @update:model-value="emit( 'update:field', 'name', $event.slice( 0, ATTRIBUTE_NAME_MAX_LENGTH ) )" />
            </div>

            <p class="text-xs font-medium text-destructive" v-if="errors.name">
              {{ errors.name }}
            </p>

            <div class="rounded-xl border border-amber-600/35 bg-amber-500/10 px-3 py-2 flex items-start justify-between gap-2.5 text-xs text-amber-900" v-if="similarExistingAttribute">
              <div class="flex items-start gap-2 min-w-0">
                <AlertCircle class="size-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                <p class="leading-snug min-w-0">
                  Já existe um atributo equivalente: <strong class="font-semibold">{{ similarExistingAttribute.name }}</strong>
                </p>
              </div>

              <button type="button" class="shrink-0 font-semibold text-amber-900 underline underline-offset-2 hover:text-gold-dark transition-colors cursor-pointer" @click="emit( 'editSimilarAttribute', similarExistingAttribute )">
                Editar existente
              </button>
            </div>
          </div>

          <!-- Storefront Filterability Toggle -->
          <div class="rounded-xl border border-gold-light/35 bg-surface/40 px-3.5 py-3 flex items-start justify-between gap-3">
            <div class="space-y-0.5 min-w-0">
              <Label for="attribute-filterable" class="text-xs font-semibold" :class="form.type === 'free_text' ? 'cursor-not-allowed text-muted-foreground' : 'cursor-pointer text-foreground'">
                Exibir nos filtros da loja
              </Label>

              <p class="text-[11px] text-muted-foreground leading-relaxed" v-if="form.type === 'free_text'">
                Atributos de texto livre aparecem apenas na ficha técnica do produto.
              </p>

              <p class="text-[11px] text-muted-foreground leading-relaxed" v-else-if="form.isFilterable">
                Exibido nos filtros do catálogo e na ficha técnica do produto.
              </p>

              <p class="text-[11px] text-muted-foreground leading-relaxed" v-else>
                Oculto nos filtros; exibido apenas na ficha técnica do produto.
              </p>
            </div>

            <Switch id="attribute-filterable" class="shrink-0 mt-0.5" :disabled="form.type === 'free_text'" :model-value="form.type === 'free_text' ? false : form.isFilterable" @update:model-value="emit( 'update:isFilterable', Boolean( $event ) )" />
          </div>

          <!-- Slug (Only shown for filterable attributes) -->
          <div class="space-y-1.5" v-if="showSlugField">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <Label for="attribute-slug" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Slug (URL amigável) <span class="text-destructive">*</span>
              </Label>

              <div class="flex items-center gap-2">
                <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold" :class="isSlugManual ? 'border-gold-light bg-surface text-foreground' : 'border-emerald-600/30 bg-emerald-500/10 text-emerald-800'">
                  {{ isSlugManual ? 'Editado manualmente' : 'Gerado automaticamente' }}
                </Badge>

                <button type="button" class="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:text-primary transition-colors cursor-pointer" v-if="isSlugManual" @click="emit( 'regenerateSlug' )">
                  <RotateCcw class="size-3" aria-hidden="true" />
                  <span>Sincronizar</span>
                </button>

                <span class="text-[11px] tabular-nums" :class="form.slug.length >= ATTRIBUTE_SLUG_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
                  {{ form.slug.length }}/{{ ATTRIBUTE_SLUG_MAX_LENGTH }}
                </span>
              </div>
            </div>

            <InputGroup class="h-10" :class="errors.slug ? 'border-destructive focus-within:ring-destructive/30' : ''">
              <InputGroupAddon align="inline-start" class="pr-0.5 max-w-[66%]">
                <InputGroupText class="font-mono text-[11px] text-muted-foreground gap-0 max-w-full" title="sagradafamilia.com.br/p/produto?">
                  <span class="hidden sm:inline truncate">sagradafamilia.com.br/p/produto?</span>
                  <span class="sm:hidden">?</span>
                </InputGroupText>
              </InputGroupAddon>

              <InputGroupInput id="attribute-slug" type="text" class="font-mono text-xs sm:text-sm px-1" :placeholder="activeTypeMeta.placeholderSlug" :maxlength="ATTRIBUTE_SLUG_MAX_LENGTH" :model-value="form.slug" @update:model-value="emit( 'updateSlugManual', $event.slice( 0, ATTRIBUTE_SLUG_MAX_LENGTH ) )" />

              <InputGroupAddon align="inline-end" class="pl-0.5 pr-2.5">
                <InputGroupText class="font-mono text-[11px] text-muted-foreground">
                  =valor
                </InputGroupText>
              </InputGroupAddon>
            </InputGroup>

            <p class="text-xs font-medium text-destructive" v-if="errors.slug">
              {{ errors.slug }}
            </p>
          </div>

          <!-- Type-Specific Section: Options -->
          <div class="space-y-2" v-if="form.type === 'options'">
            <div class="flex items-center justify-between gap-2">
              <Label for="attribute-value-input" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Opções predefinidas <span class="text-destructive">*</span>
              </Label>

              <span class="text-[11px] tabular-nums" :class="form.values.length >= ATTRIBUTE_VALUES_MAX_COUNT ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
                {{ form.values.length }}/{{ ATTRIBUTE_VALUES_MAX_COUNT }}
              </span>
            </div>

            <div class="flex flex-wrap gap-1.5" v-if="form.values.length > 0">
              <template v-for="( val, index ) in form.values" :key="val">
                <Tooltip v-if="isValueLocked( val )">
                  <TooltipTrigger :as-child="true">
                    <span class="inline-flex items-center gap-1 rounded-full border border-amber-600/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-900 max-w-full cursor-help">
                      <Lock class="size-3 shrink-0 text-amber-700" aria-hidden="true" />
                      <span class="truncate">{{ val }}</span>
                    </span>
                  </TooltipTrigger>

                  <TooltipContent side="top" class="max-w-xs whitespace-normal leading-relaxed">
                    Em uso por variações de produto. Remova esta opção das variações dos produtos vinculados antes de excluí-la aqui.
                  </TooltipContent>
                </Tooltip>

                <span class="inline-flex items-center gap-1 rounded-full border border-gold-light/60 bg-surface/75 px-2.5 py-0.5 text-xs font-medium text-foreground max-w-full" v-else>
                  <span class="truncate">{{ val }}</span>

                  <button type="button" class="text-muted-foreground hover:text-destructive transition-colors cursor-pointer shrink-0" :aria-label="`Remover opção ${ val }`" @click="emit( 'removeValue', index )">
                    <X class="size-3" aria-hidden="true" />
                  </button>
                </span>
              </template>
            </div>

            <InputGroup class="h-9" :class="valueError || errors.values ? 'border-destructive focus-within:ring-destructive/30' : ''">
              <InputGroupInput id="attribute-value-input" type="text" placeholder="Ex.: Resina, Madeira, Pérola..." class="text-xs sm:text-sm" :maxlength="ATTRIBUTE_VALUE_MAX_LENGTH" :disabled="form.values.length >= ATTRIBUTE_VALUES_MAX_COUNT" v-model="valueDraft" @keydown.enter.prevent="handleAddValue" @keydown="handleValueKeydown" />

              <InputGroupAddon align="inline-end">
                <InputGroupButton aria-label="Adicionar opção" :disabled="valueDraft.trim().length === 0 || form.values.length >= ATTRIBUTE_VALUES_MAX_COUNT" @click="handleAddValue">
                  <Plus class="size-3.5" aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>

            <p class="text-xs font-medium text-destructive" v-if="valueError || errors.values">
              {{ valueError || errors.values }}
            </p>

            <p class="text-[11px] text-muted-foreground leading-relaxed" v-else>
              Pressione <strong class="font-semibold text-foreground">Enter</strong> ou <strong class="font-semibold text-foreground">vírgula</strong> para adicionar cada opção disponível na ficha e variações.
            </p>
          </div>

          <!-- Type-Specific Section: Free Text -->
          <div class="rounded-xl border border-gold-light/30 bg-surface/45 px-3.5 py-3 flex items-start gap-2.5 text-xs text-muted-foreground" v-else-if="form.type === 'free_text'">
            <Info class="size-4 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
            <p class="leading-relaxed">
              Não requer opções predefinidas. O texto será preenchido individualmente em cada produto (ex.: lista de ingredientes, cuidados ou observações técnicas).
            </p>
          </div>

          <!-- Type-Specific Section: Numeric -->
          <div class="space-y-2" v-else-if="form.type === 'numeric'">
            <div class="flex items-center justify-between gap-2">
              <Label for="attribute-unit" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Unidade de medida <span class="font-normal normal-case tracking-normal text-muted-foreground/80">(opcional)</span>
              </Label>

              <span class="text-[11px] tabular-nums" :class="form.unit.length >= ATTRIBUTE_UNIT_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
                {{ form.unit.length }}/{{ ATTRIBUTE_UNIT_MAX_LENGTH }}
              </span>
            </div>

            <Input id="attribute-unit" type="text" placeholder="Ex.: cm, g, ml" class="h-10 rounded-xl border-gold-light/50 bg-background" :maxlength="ATTRIBUTE_UNIT_MAX_LENGTH" :class="errors.unit ? 'border-destructive focus-visible:ring-destructive/30' : ''" :model-value="form.unit" @update:model-value="emit( 'update:field', 'unit', $event.slice( 0, ATTRIBUTE_UNIT_MAX_LENGTH ) )" />

            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[11px] text-muted-foreground mr-0.5">Sugestões:</span>

              <button type="button" class="rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer" v-for="suggestion in NUMERIC_UNIT_SUGGESTIONS" :key="suggestion" :class="form.unit.trim() === suggestion ? 'border-primary bg-primary/15 text-gold-dark font-semibold' : 'border-gold-light/45 bg-background text-muted-foreground hover:border-gold-light hover:text-foreground'" @click="toggleUnitSuggestion( suggestion )">
                {{ suggestion }}
              </button>
            </div>

            <p class="text-xs font-medium text-destructive" v-if="errors.unit">
              {{ errors.unit }}
            </p>
          </div>

          <!-- Type-Specific Section: Boolean -->
          <div class="space-y-2" v-else-if="form.type === 'boolean'">
            <Label class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Rótulos das duas opções <span class="text-destructive">*</span>
            </Label>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div class="space-y-1">
                <Label for="attribute-bool-true" class="text-[11px] font-medium text-muted-foreground">
                  Primeira opção <span class="text-destructive">*</span>
                </Label>

                <Input id="attribute-bool-true" type="text" placeholder="Ex.: Sim, Com Zíper" class="h-9 rounded-xl border-gold-light/50 bg-background text-xs sm:text-sm" :maxlength="ATTRIBUTE_VALUE_MAX_LENGTH" :class="errors.booleanTrueLabel ? 'border-destructive focus-visible:ring-destructive/30' : ''" :model-value="form.booleanTrueLabel" @update:model-value="emit( 'update:field', 'booleanTrueLabel', $event.slice( 0, ATTRIBUTE_VALUE_MAX_LENGTH ) )" />

                <p class="text-xs font-medium text-destructive" v-if="errors.booleanTrueLabel">
                  {{ errors.booleanTrueLabel }}
                </p>
              </div>

              <div class="space-y-1">
                <Label for="attribute-bool-false" class="text-[11px] font-medium text-muted-foreground">
                  Segunda opção <span class="text-destructive">*</span>
                </Label>

                <Input id="attribute-bool-false" type="text" placeholder="Ex.: Não, Sem Zíper" class="h-9 rounded-xl border-gold-light/50 bg-background text-xs sm:text-sm" :maxlength="ATTRIBUTE_VALUE_MAX_LENGTH" :class="errors.booleanFalseLabel ? 'border-destructive focus-visible:ring-destructive/30' : ''" :model-value="form.booleanFalseLabel" @update:model-value="emit( 'update:field', 'booleanFalseLabel', $event.slice( 0, ATTRIBUTE_VALUE_MAX_LENGTH ) )" />

                <p class="text-xs font-medium text-destructive" v-if="errors.booleanFalseLabel">
                  {{ errors.booleanFalseLabel }}
                </p>
              </div>
            </div>

            <p class="text-[11px] text-muted-foreground leading-relaxed">
              Defina os dois rótulos possíveis deste atributo (ex.: <strong class="font-semibold text-foreground">Sim</strong> / <strong class="font-semibold text-foreground">Não</strong> ou <strong class="font-semibold text-foreground">Com Zíper</strong> / <strong class="font-semibold text-foreground">Sem Zíper</strong>).
            </p>
          </div>

          <!-- Live Attribute Preview -->
          <div class="rounded-xl border border-gold-light/30 bg-surface/45 px-3.5 py-2.5 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Prévia do atributo
              </span>

              <div class="flex items-center gap-1.5">
                <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold gap-1" :class="activeTypeMeta.badgeClass">
                  <component class="size-2.5 shrink-0" aria-hidden="true" :is="activeTypeMeta.icon" />
                  <span>{{ activeTypeMeta.label }}</span>
                </Badge>

                <span class="text-[10px] font-medium text-muted-foreground">
                  {{ effectiveIsFilterable ? 'Filtro + Ficha' : 'Apenas ficha' }}
                </span>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-semibold text-foreground truncate">
                {{ previewName }}
              </span>

              <span class="font-mono text-[11px] text-muted-foreground truncate max-w-[180px]" v-if="showSlugField">
                ?{{ previewSlug }}=valor
              </span>
            </div>

            <div class="flex flex-wrap gap-1.5" v-if="form.type === 'options'">
              <span class="inline-flex items-center rounded-full border border-gold-light/55 bg-background px-2.5 py-0.5 text-[11px] font-medium text-foreground" v-for="val in previewOptions" :key="val">
                {{ val }}
              </span>
            </div>

            <div class="rounded-lg border border-dashed border-gold-light/50 bg-background/70 px-2.5 py-1.5 text-[11px] text-muted-foreground italic" v-else-if="form.type === 'free_text'">
              Texto preenchido individualmente no produto...
            </div>

            <div class="inline-flex items-baseline gap-1 rounded-lg border border-gold-light/50 bg-background px-2.5 py-1 text-xs font-semibold text-foreground tabular-nums" v-else-if="form.type === 'numeric'">
              <span>25</span>
              <span class="text-muted-foreground font-medium" v-if="form.unit.trim().length > 0">{{ form.unit.trim() }}</span>
            </div>

            <div class="inline-flex items-center gap-1.5" v-else-if="form.type === 'boolean'">
              <span class="inline-flex items-center rounded-full border border-primary/45 bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-gold-dark">
                {{ form.booleanTrueLabel.trim() || 'Sim' }}
              </span>
              <span class="inline-flex items-center rounded-full border border-gold-light/55 bg-background px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                {{ form.booleanFalseLabel.trim() || 'Não' }}
              </span>
            </div>
          </div>
        </CardContent>

        <CardFooter class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 border-t border-gold-light/20 bg-surface/40 px-5 py-3.5">
          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" :disabled="isSubmitting || isAnalyzingUpdate" @click="handleSecondaryAction">
            {{ mode === 'edit' ? 'Cancelar edição' : 'Limpar campos' }}
          </Button>

          <Button type="submit" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm btn-sheen cursor-pointer" :disabled="isSubmitting || isAnalyzingUpdate">
            <component class="size-4" aria-hidden="true" :is="mode === 'edit' ? Save : Plus" />
            <span>{{ submitButtonText }}</span>
          </Button>
        </CardFooter>
      </form>
    </Card>
  </TooltipProvider>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { AlertCircle, FilePenLine, Info, Lock, Plus, RotateCcw, Save, SlidersHorizontal, X } from '@lucide/vue';
  import { ATTRIBUTE_NAME_MAX_LENGTH, ATTRIBUTE_SLUG_MAX_LENGTH, ATTRIBUTE_UNIT_MAX_LENGTH, ATTRIBUTE_VALUE_MAX_LENGTH, ATTRIBUTE_VALUES_MAX_COUNT, type AttributeDto, type AttributeType } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@sagrada-familia/ui/card';
  import { Input } from '@sagrada-familia/ui/input';
  import { Label } from '@sagrada-familia/ui/label';
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
  import { Switch } from '@/components/ui/switch';
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
  import type { AttributeFormMode, AttributeFormState } from '@/composables/useAttributesPage';
  import { slugifyText } from '@sagrada-familia/contracts';
  import { ATTRIBUTE_TYPE_META, ATTRIBUTE_TYPE_OPTIONS, NUMERIC_UNIT_SUGGESTIONS } from '@/lib/attribute-types';

  const props = defineProps<{
    mode: AttributeFormMode;
    editingAttributeId: number | null;
    form: AttributeFormState;
    isSlugManual: boolean;
    errors: Record<string, string>;
    similarExistingAttribute: AttributeDto | null;
    isValueLocked: ( value: string ) => boolean;
    addValue: ( raw: string ) => { ok: boolean; error?: string };
    isSubmitting?: boolean;
    isAnalyzingUpdate?: boolean;
  }>();

  const emit = defineEmits<{
    'update:field': [ field: 'name' | 'slug' | 'unit' | 'booleanTrueLabel' | 'booleanFalseLabel', value: string ];
    'update:type': [ value: AttributeType ];
    'update:isFilterable': [ value: boolean ];
    updateSlugManual: [ value: string ];
    regenerateSlug: [];
    removeValue: [ index: number ];
    editSimilarAttribute: [ attr: AttributeDto ];
    submit: [];
    resetForm: [];
    cancelEdit: [];
  }>();

  const nameInputContainerRef = ref<HTMLElement | null>( null );
  const valueDraft = ref<string>( '' );
  const valueError = ref<string>( '' );

  const clearValueDraft = () => {
    valueDraft.value = '';
    valueError.value = '';
  };

  watch( [ () => props.mode, () => props.editingAttributeId, () => props.form.type ], () => {
    clearValueDraft();
  } );

  watch( valueDraft, () => {
    if ( valueError.value ) {
      valueError.value = '';
    }
  } );

  const typeGroupRef = ref<HTMLElement | null>( null );

  const handleSelectType = ( nextType: AttributeType ) => {
    if ( props.mode === 'edit' ) {
      return;
    }

    emit( 'update:type', nextType );
  };

  const handleTypeKeydown = ( event: KeyboardEvent, currentIndex: number ) => {
    if ( props.mode === 'edit' ) {
      return;
    }

    let delta = 0;
    if ( event.key === 'ArrowRight' || event.key === 'ArrowDown' ) {
      delta = 1;
    } else if ( event.key === 'ArrowLeft' || event.key === 'ArrowUp' ) {
      delta = -1;
    } else {
      return;
    }

    event.preventDefault();
    const total = ATTRIBUTE_TYPE_OPTIONS.length;
    const nextIndex = ( currentIndex + delta + total ) % total;
    const nextOption = ATTRIBUTE_TYPE_OPTIONS[ nextIndex ];
    if ( !nextOption ) {
      return;
    }

    emit( 'update:type', nextOption.value );
    typeGroupRef.value?.querySelectorAll<HTMLButtonElement>( '[role="radio"]' )[ nextIndex ]?.focus();
  };

  const handleAddValue = (): boolean => {
    const result = props.addValue( valueDraft.value );
    if ( result.ok ) {
      clearValueDraft();
      return true;
    }

    if ( result.error ) {
      valueError.value = result.error;
    }
    return false;
  };

  const handleFormSubmit = () => {
    if ( props.form.type === 'options' && valueDraft.value.trim().length > 0 && !handleAddValue() ) {
      return;
    }

    emit( 'submit' );
  };

  const handleValueKeydown = ( event: KeyboardEvent ) => {
    if ( event.key === ',' ) {
      event.preventDefault();
      handleAddValue();
    } else if ( event.key === 'Backspace' && valueDraft.value.length === 0 && props.form.values.length > 0 ) {
      for ( let i = props.form.values.length - 1; i >= 0; i-- ) {
        const candidate = props.form.values[ i ];
        if ( candidate !== undefined && !props.isValueLocked( candidate ) ) {
          emit( 'removeValue', i );
          break;
        }
      }
    }
  };

  const toggleUnitSuggestion = ( suggestion: string ) => {
    const nextUnit = props.form.unit.trim() === suggestion ? '' : suggestion;
    emit( 'update:field', 'unit', nextUnit );
  };

  const activeTypeMeta = computed( () => ATTRIBUTE_TYPE_META[ props.form.type ] );

  const effectiveIsFilterable = computed<boolean>( () => {
    return props.form.type !== 'free_text' && props.form.isFilterable;
  } );

  const showSlugField = effectiveIsFilterable;

  const previewName = computed<string>( () => {
    const trimmed = props.form.name.trim();
    if ( trimmed.length > 0 ) {
      return trimmed;
    }

    return activeTypeMeta.value.placeholderName.replace( /^Ex\.:\s*/, '' );
  } );

  const previewSlug = computed<string>( () => {
    const trimmed = props.form.slug.trim();
    if ( trimmed.length > 0 ) {
      return trimmed;
    }

    return slugifyText( previewName.value );
  } );

  const previewOptions = computed<string[]>( () => {
    if ( props.form.values.length > 0 ) {
      return props.form.values.slice( 0, 4 );
    }

    return [ 'Opção 1', 'Opção 2' ];
  } );

  const submitButtonText = computed<string>( () => {
    if ( props.isAnalyzingUpdate ) {
      return 'Verificando...';
    }
    if ( props.isSubmitting ) {
      return 'Salvando...';
    }

    return props.mode === 'edit' ? 'Salvar alterações' : 'Criar atributo';
  } );

  const handleSecondaryAction = () => {
    clearValueDraft();
    if ( props.mode === 'edit' ) {
      emit( 'cancelEdit' );
    } else {
      emit( 'resetForm' );
    }
  };

  const focusNameInput = () => {
    nameInputContainerRef.value?.querySelector<HTMLInputElement>( 'input' )?.focus();
  };

  defineExpose( { focusNameInput, clearValueDraft } );
</script>
