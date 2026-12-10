<template>
  <Card class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
    <CardHeader class="flex flex-row items-center justify-between gap-3 border-b border-gold-light/25 bg-dark text-background px-5 py-3.5">
      <div class="flex items-center gap-3 min-w-0">
        <span class="size-8 rounded-xl bg-gold-bright/15 border border-gold-bright/35 text-gold-bright flex items-center justify-center shrink-0" aria-hidden="true">
          <component class="size-4" :is="mode === 'edit' ? FilePenLine : Tag" />
        </span>

        <CardTitle class="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-snug text-background truncate">
          {{ mode === 'edit' ? 'Editar Tag' : 'Nova Tag' }}
        </CardTitle>
      </div>

      <div class="flex items-center gap-2 shrink-0" v-if="mode === 'edit'">
        <Badge variant="outline" class="rounded-full border-gold-bright/40 bg-gold-bright/15 px-2 py-0 text-[10px] font-semibold text-gold-bright">
          Editando
        </Badge>

        <button type="button" class="text-xs font-semibold text-background/80 hover:text-gold-bright transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed" :disabled="isSubmitting" @click="emit( 'cancelEdit' )">
          Cancelar
        </button>
      </div>
    </CardHeader>

    <form @submit.prevent="handleFormSubmit">
      <CardContent class="p-5 space-y-4">
        <!-- Group Visual Selector Cards -->
        <div class="space-y-1.5">
          <Label class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Grupo <span class="text-destructive">*</span>
          </Label>

          <div role="radiogroup" aria-label="Grupo da tag" class="grid grid-cols-3 gap-2">
            <button type="button" role="radio" class="group flex flex-col items-center text-center gap-1.5 rounded-xl border px-2.5 py-2.5 transition-all duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer" v-for="option in TAG_GROUP_OPTIONS" :key="option.value" :aria-checked="form.group === option.value" :class="form.group === option.value ? option.activeCardClass : 'border-gold-light/40 bg-background/85 text-muted-foreground hover:border-gold-light hover:bg-surface/65 hover:text-foreground'" @click="emit( 'update:field', 'group', option.value )">
              <span class="size-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors" aria-hidden="true" :class="form.group === option.value ? option.iconWrapClass : 'border-gold-light/30 bg-surface/60 text-muted-foreground group-hover:text-foreground'">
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

          <p class="text-xs font-medium text-destructive" v-if="errors.group">
            {{ errors.group }}
          </p>
        </div>

        <!-- Name -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <Label for="tag-name" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Nome da tag <span class="text-destructive">*</span>
            </Label>

            <span class="text-[11px] tabular-nums" :class="form.name.length >= TAG_NAME_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
              {{ form.name.length }}/{{ TAG_NAME_MAX_LENGTH }}
            </span>
          </div>

          <div ref="nameInputContainerRef">
            <Input id="tag-name" type="text" class="h-10 rounded-xl border-gold-light/50 bg-background font-medium" :placeholder="activeGroupMeta.placeholderName" :maxlength="TAG_NAME_MAX_LENGTH" :class="errors.name ? 'border-destructive focus-visible:ring-destructive/30' : ''" :model-value="form.name" @update:model-value="emit( 'update:field', 'name', $event.slice( 0, TAG_NAME_MAX_LENGTH ) )" />
          </div>

          <p class="text-xs font-medium text-destructive" v-if="errors.name">
            {{ errors.name }}
          </p>

          <p class="text-[11px] text-muted-foreground leading-relaxed" v-else-if="form.group === 'devotion'">
            Padrão da vitrine: use <strong class="font-semibold text-foreground">N. Sra.</strong> para títulos marianos e <strong class="font-semibold text-foreground">São</strong> / <strong class="font-semibold text-foreground">Santa</strong> por extenso.
          </p>

          <div class="rounded-xl border border-amber-600/35 bg-amber-500/10 px-3 py-2 flex items-start justify-between gap-2.5 text-xs text-amber-900" v-if="similarExistingTag">
            <div class="flex items-start gap-2 min-w-0">
              <AlertCircle class="size-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
              <p class="leading-snug min-w-0">
                Já existe uma tag equivalente: <strong class="font-semibold">{{ similarExistingTag.name }}</strong>
              </p>
            </div>

            <button type="button" class="shrink-0 font-semibold text-amber-900 underline underline-offset-2 hover:text-gold-dark transition-colors cursor-pointer" @click="emit( 'editSimilarTag', similarExistingTag )">
              Editar existente
            </button>
          </div>
        </div>

        <!-- Slug -->
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <Label for="tag-slug" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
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

              <span class="text-[11px] tabular-nums" :class="form.slug.length >= TAG_SLUG_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
                {{ form.slug.length }}/{{ TAG_SLUG_MAX_LENGTH }}
              </span>
            </div>
          </div>

          <InputGroup class="h-10" :class="errors.slug ? 'border-destructive focus-within:ring-destructive/30' : ''">
            <InputGroupAddon align="inline-start" class="pr-0.5 max-w-[68%]">
              <InputGroupText class="font-mono text-[11px] text-muted-foreground max-w-full" title="sagradafamilia.com.br/?tag=">
                <span class="hidden sm:inline truncate">sagradafamilia.com.br/?tag=</span>
                <span class="sm:hidden">#</span>
              </InputGroupText>
            </InputGroupAddon>

            <InputGroupInput id="tag-slug" type="text" class="font-mono text-xs sm:text-sm px-1.5" :placeholder="activeGroupMeta.placeholderSlug" :maxlength="TAG_SLUG_MAX_LENGTH" :model-value="form.slug" @update:model-value="emit( 'updateSlugManual', $event.slice( 0, TAG_SLUG_MAX_LENGTH ) )" />
          </InputGroup>

          <p class="text-xs font-medium text-destructive" v-if="errors.slug">
            {{ errors.slug }}
          </p>
        </div>

        <!-- Search Synonyms (Aliases) -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <Label for="tag-alias-input" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Sinônimos de busca <span class="font-normal normal-case tracking-normal text-muted-foreground/80">(opcional)</span>
            </Label>

            <span class="text-[11px] tabular-nums" :class="form.aliases.length >= TAG_ALIASES_MAX_COUNT ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
              {{ form.aliases.length }}/{{ TAG_ALIASES_MAX_COUNT }}
            </span>
          </div>

          <div class="flex flex-wrap gap-1.5" v-if="form.aliases.length > 0">
            <span class="inline-flex items-center gap-1 rounded-full border border-gold-light/60 bg-surface/75 px-2.5 py-0.5 text-xs font-medium text-foreground max-w-full" v-for="( alias, index ) in form.aliases" :key="alias">
              <span class="truncate">{{ alias }}</span>

              <button type="button" class="text-muted-foreground hover:text-destructive transition-colors cursor-pointer shrink-0" :aria-label="`Remover sinônimo ${ alias }`" @click="emit( 'removeAlias', index )">
                <X class="size-3" aria-hidden="true" />
              </button>
            </span>
          </div>

          <InputGroup class="h-9" :class="aliasError ? 'border-destructive focus-within:ring-destructive/30' : ''">
            <InputGroupInput id="tag-alias-input" type="text" class="text-xs sm:text-sm" :placeholder="activeGroupMeta.placeholderAlias" :maxlength="TAG_ALIAS_MAX_LENGTH" :disabled="form.aliases.length >= TAG_ALIASES_MAX_COUNT" v-model="aliasDraft" @keydown.enter.prevent="handleAddAlias" @keydown="handleAliasKeydown" />

            <InputGroupAddon align="inline-end">
              <InputGroupButton aria-label="Adicionar sinônimo" :disabled="aliasDraft.trim().length === 0 || form.aliases.length >= TAG_ALIASES_MAX_COUNT" @click="handleAddAlias">
                <Plus class="size-3.5" aria-hidden="true" />
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>

          <p class="text-xs font-medium text-destructive" v-if="aliasError">
            {{ aliasError }}
          </p>

          <p class="text-[11px] text-muted-foreground leading-relaxed" v-else>
            Termos alternativos para busca na loja e no painel. Abreviações como N. Sra. e S. já são reconhecidas automaticamente.
          </p>
        </div>

        <!-- Live Tag Pill Preview -->
        <div class="rounded-xl border border-gold-light/30 bg-surface/45 px-3.5 py-2.5 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Prévia da tag
            </span>

            <span class="text-[11px] text-muted-foreground">
              {{ activeGroupMeta.singularLabel }}
            </span>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="outline" class="rounded-full px-2.5 py-0.5 text-xs font-semibold gap-1.5 max-w-full" :class="activeGroupMeta.badgeClass">
              <component class="size-3 shrink-0" aria-hidden="true" :is="activeGroupMeta.icon" />
              <span class="truncate">{{ previewLabel }}</span>
            </Badge>

            <span class="font-mono text-[11px] text-muted-foreground truncate max-w-[180px]">
              #{{ previewSlug }}
            </span>
          </div>
        </div>

        <!-- Collapsible SEO Section -->
        <TagSeoSection :seo-title="form.seoTitle" :seo-description="form.seoDescription" :fallback-name="form.name" :slug="form.slug" :group="form.group" @update:seo-title="emit( 'update:field', 'seoTitle', $event )" @update:seo-description="emit( 'update:field', 'seoDescription', $event )" />
      </CardContent>

      <CardFooter class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 border-t border-gold-light/20 bg-surface/40 px-5 py-3.5">
        <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" :disabled="isSubmitting" @click="handleSecondaryAction">
          {{ mode === 'edit' ? 'Cancelar edição' : 'Limpar campos' }}
        </Button>

        <Button type="submit" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm btn-sheen cursor-pointer" :disabled="isSubmitting">
          <component class="size-4" aria-hidden="true" :is="mode === 'edit' ? Save : Plus" />
          <span>{{ isSubmitting ? 'Salvando...' : submitLabel }}</span>
        </Button>
      </CardFooter>
    </form>
  </Card>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { AlertCircle, FilePenLine, Plus, RotateCcw, Save, Tag, X } from '@lucide/vue';
  import { TAG_ALIAS_MAX_LENGTH, TAG_ALIASES_MAX_COUNT, TAG_NAME_MAX_LENGTH, TAG_SLUG_MAX_LENGTH, type TagDto } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@sagrada-familia/ui/card';
  import { Input } from '@sagrada-familia/ui/input';
  import { Label } from '@sagrada-familia/ui/label';
  import TagSeoSection from '@/components/tags/TagSeoSection.vue';
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
  import type { TagFormMode, TagFormState } from '@/composables/useTagsPage';
  import { slugifyText } from '@sagrada-familia/contracts';
  import { TAG_GROUP_META, TAG_GROUP_OPTIONS } from '@/lib/tag-groups';

  const props = defineProps<{
    mode: TagFormMode;
    editingTagId: number | null;
    form: TagFormState;
    isSlugManual: boolean;
    errors: Record<string, string>;
    similarExistingTag: TagDto | null;
    addAlias: ( raw: string ) => { ok: boolean; error?: string };
    isSubmitting?: boolean;
  }>();

  const emit = defineEmits<{
    'update:field': [ field: 'name' | 'slug' | 'group' | 'seoTitle' | 'seoDescription', value: string ];
    updateSlugManual: [ value: string ];
    regenerateSlug: [];
    removeAlias: [ index: number ];
    editSimilarTag: [ tag: TagDto ];
    submit: [];
    resetForm: [];
    cancelEdit: [];
  }>();

  const nameInputContainerRef = ref<HTMLElement | null>( null );
  const aliasDraft = ref<string>( '' );
  const aliasError = ref<string>( '' );

  const clearAliasDraft = () => {
    aliasDraft.value = '';
    aliasError.value = '';
  };

  watch( [ () => props.mode, () => props.editingTagId ], () => {
    clearAliasDraft();
  } );

  watch( aliasDraft, () => {
    if ( aliasError.value ) {
      aliasError.value = '';
    }
  } );

  const handleAddAlias = (): boolean => {
    const result = props.addAlias( aliasDraft.value );
    if ( result.ok ) {
      clearAliasDraft();
      return true;
    }

    if ( result.error ) {
      aliasError.value = result.error;
    }
    return false;
  };

  const handleFormSubmit = () => {
    if ( aliasDraft.value.trim().length > 0 && !handleAddAlias() ) {
      return;
    }

    emit( 'submit' );
  };

  const handleAliasKeydown = ( event: KeyboardEvent ) => {
    if ( event.key === ',' ) {
      event.preventDefault();
      handleAddAlias();
    } else if ( event.key === 'Backspace' && aliasDraft.value.length === 0 && props.form.aliases.length > 0 ) {
      emit( 'removeAlias', props.form.aliases.length - 1 );
    }
  };

  const activeGroupMeta = computed( () => TAG_GROUP_META[ props.form.group ] );

  const previewLabel = computed<string>( () => {
    const trimmed = props.form.name.trim();
    if ( trimmed.length > 0 ) {
      return trimmed;
    }

    return activeGroupMeta.value.placeholderName.replace( /^Ex\.:\s*/, '' );
  } );

  const previewSlug = computed<string>( () => {
    const trimmed = props.form.slug.trim();
    if ( trimmed.length > 0 ) {
      return trimmed;
    }

    return slugifyText( previewLabel.value );
  } );

  const submitLabel = computed<string>( () => {
    return props.mode === 'edit' ? 'Salvar alterações' : 'Criar tag';
  } );

  const handleSecondaryAction = () => {
    clearAliasDraft();
    if ( props.mode === 'edit' ) {
      emit( 'cancelEdit' );
    } else {
      emit( 'resetForm' );
    }
  };

  const focusNameInput = () => {
    nameInputContainerRef.value?.querySelector<HTMLInputElement>( 'input' )?.focus();
  };

  defineExpose( { focusNameInput, clearAliasDraft } );
</script>
