<template>
  <Card class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
    <CardHeader class="flex flex-row items-center justify-between gap-3 border-b border-gold-light/25 bg-dark text-background px-5 py-3.5">
      <div class="flex items-center gap-3 min-w-0">
        <span class="size-8 rounded-xl bg-gold-bright/15 border border-gold-bright/35 text-gold-bright flex items-center justify-center shrink-0" aria-hidden="true">
          <component class="size-4" :is="mode === 'edit' ? FilePenLine : FolderPlus" />
        </span>

        <CardTitle class="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-snug text-background truncate">
          {{ headerTitle }}
        </CardTitle>
      </div>

      <div class="flex items-center gap-2 shrink-0" v-if="mode === 'edit'">
        <Badge variant="outline" class="rounded-full border-gold-bright/40 bg-gold-bright/15 px-2 py-0 text-[10px] font-semibold text-gold-bright">
          Editando
        </Badge>

        <button type="button" class="text-xs font-semibold text-background/80 hover:text-gold-bright transition-colors cursor-pointer" @click="emit( 'cancelEdit' )">
          Cancelar
        </button>
      </div>
    </CardHeader>

    <form @submit.prevent="emit( 'submit' )">
      <CardContent class="p-5 space-y-4">
        <!-- Parent Category Selector -->
        <div class="space-y-1.5">
          <Label for="category-parent" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Categoria pai
          </Label>

          <Select :disabled="!canChangeParent" :model-value="parentSelectValue" @update:model-value="handleParentChange">
            <SelectTrigger id="category-parent" class="h-10 rounded-xl border-gold-light/50 bg-background">
              <SelectValue placeholder="Nenhuma (Categoria principal)" />
            </SelectTrigger>

            <SelectContent>
              <SelectGroup>
                <SelectItem :value="NONE_PARENT_VALUE">
                  Nenhuma (Categoria principal)
                </SelectItem>

                <SelectItem v-for="parent in parentOptions" :key="parent.id" :value="parent.id">
                  {{ parent.name }}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <p class="text-[11px] text-muted-foreground leading-relaxed" v-if="!canChangeParent">
            Esta categoria possui subcategorias vinculadas e não pode ser convertida em subcategoria.
          </p>

          <p class="text-[11px] text-muted-foreground leading-relaxed" v-else-if="isTopLevel">
            Categorias principais possuem sobretítulo, descrição e imagem para o mega menu.
          </p>

          <p class="text-[11px] text-muted-foreground leading-relaxed" v-else>
            Subcategoria vinculada a <strong class="font-semibold text-foreground">{{ parentCategory?.name }}</strong> (2 níveis no máximo).
          </p>
        </div>

        <!-- Name -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <Label for="category-name" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              {{ isTopLevel ? 'Nome da categoria' : 'Nome da subcategoria' }} <span class="text-destructive">*</span>
            </Label>

            <span class="text-[11px] tabular-nums" :class="form.name.length >= CATEGORY_NAME_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
              {{ form.name.length }}/{{ CATEGORY_NAME_MAX_LENGTH }}
            </span>
          </div>

          <Input id="category-name" type="text" class="h-10 rounded-xl border-gold-light/50 bg-background font-medium" :placeholder="isTopLevel ? 'Ex.: Imagens Sacras' : 'Ex.: Sagrada Família'" :maxlength="CATEGORY_NAME_MAX_LENGTH" :class="errors.name ? 'border-destructive focus-visible:ring-destructive/30' : ''" :model-value="form.name" @update:model-value="updateField( 'name', String( $event ).slice( 0, CATEGORY_NAME_MAX_LENGTH ) )" />

          <p class="text-xs font-medium text-destructive" v-if="errors.name">
            {{ errors.name }}
          </p>
        </div>

        <!-- Slug -->
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <Label for="category-slug" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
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

              <span class="text-[11px] tabular-nums" :class="form.slug.length >= CATEGORY_SLUG_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
                {{ form.slug.length }}/{{ CATEGORY_SLUG_MAX_LENGTH }}
              </span>
            </div>
          </div>

          <InputGroup class="h-10" :class="errors.slug ? 'border-destructive focus-within:ring-destructive/30' : ''">
            <InputGroupAddon align="inline-start" class="hidden sm:flex">
              <InputGroupText class="font-mono text-xs text-muted-foreground">
                {{ slugPrefix }}
              </InputGroupText>
            </InputGroupAddon>

            <InputGroupInput id="category-slug" type="text" class="font-mono text-xs sm:text-sm" :placeholder="isTopLevel ? 'imagens-sacras' : 'sagrada-familia'" :maxlength="CATEGORY_SLUG_MAX_LENGTH" :model-value="form.slug" @update:model-value="emit( 'updateSlugManual', String( $event ).slice( 0, CATEGORY_SLUG_MAX_LENGTH ) )" />
          </InputGroup>

          <p class="text-xs font-medium text-destructive" v-if="errors.slug">
            {{ errors.slug }}
          </p>
        </div>

        <!-- Top-Level Only Fields -->
        <template v-if="isTopLevel">
          <!-- Eyebrow -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <Label for="category-eyebrow" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Eyebrow (Sobretítulo) <span class="text-destructive">*</span>
              </Label>

              <span class="text-[11px] tabular-nums" :class="form.eyebrow.length >= CATEGORY_EYEBROW_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
                {{ form.eyebrow.length }}/{{ CATEGORY_EYEBROW_MAX_LENGTH }}
              </span>
            </div>

            <Input id="category-eyebrow" type="text" placeholder="Ex.: Arte Sacra & Escultura" class="h-10 rounded-xl border-gold-light/50 bg-background" :maxlength="CATEGORY_EYEBROW_MAX_LENGTH" :class="errors.eyebrow ? 'border-destructive focus-visible:ring-destructive/30' : ''" :model-value="form.eyebrow" @update:model-value="updateField( 'eyebrow', String( $event ).slice( 0, CATEGORY_EYEBROW_MAX_LENGTH ) )" />

            <p class="text-[11px] text-muted-foreground" v-if="!errors.eyebrow">
              Exibido acima do título na página da categoria: <span class="font-semibold text-gold-dark">&dagger; {{ form.eyebrow.trim() || 'Arte Sacra & Escultura' }}</span>
            </p>

            <p class="text-xs font-medium text-destructive" v-else>
              {{ errors.eyebrow }}
            </p>
          </div>

          <!-- Description -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <Label for="category-description" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Descrição da categoria <span class="text-destructive">*</span>
              </Label>

              <span class="text-[11px] tabular-nums" :class="form.description.length >= CATEGORY_DESCRIPTION_MAX_LENGTH ? 'text-amber-700 font-semibold' : 'text-muted-foreground'">
                {{ form.description.length }}/{{ CATEGORY_DESCRIPTION_MAX_LENGTH }}
              </span>
            </div>

            <Textarea id="category-description" rows="3" placeholder="Texto editorial exibido logo abaixo do título na página pública da categoria." :maxlength="CATEGORY_DESCRIPTION_MAX_LENGTH" :class="errors.description ? 'border-destructive focus-visible:ring-destructive/30' : ''" :model-value="form.description" @update:model-value="updateField( 'description', String( $event ).slice( 0, CATEGORY_DESCRIPTION_MAX_LENGTH ) )" />

            <p class="text-xs font-medium text-destructive" v-if="errors.description">
              {{ errors.description }}
            </p>
          </div>

          <!-- Mega Menu Desktop Image -->
          <div class="space-y-1.5">
            <Label class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Imagem do Mega Menu (Desktop) <span class="text-destructive">*</span>
            </Label>

            <CategoryImageUpload :model-value="form.megaMenuImageUrl" :category-name="form.name" :error="errors.megaMenuImageUrl" @update:model-value="updateField( 'megaMenuImageUrl', $event )" />
          </div>
        </template>

        <!-- Collapsible SEO Section (Categories & Subcategories) -->
        <CategorySeoSection :seo-title="form.seoTitle" :seo-description="form.seoDescription" :fallback-name="form.name" :fallback-description="form.description" :slug="form.slug" :parent-name="parentCategory?.name" :parent-slug="parentCategory?.slug" :preview-image-url="isTopLevel ? form.megaMenuImageUrl : undefined" :is-top-level="isTopLevel" @update:seo-title="updateField( 'seoTitle', $event )" @update:seo-description="updateField( 'seoDescription', $event )" />
      </CardContent>

      <CardFooter class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 border-t border-gold-light/20 bg-surface/40 px-5 py-3.5">
        <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="handleSecondaryAction">
          {{ mode === 'edit' ? 'Cancelar edição' : 'Limpar campos' }}
        </Button>

        <Button type="submit" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm btn-sheen cursor-pointer">
          <component class="size-4" aria-hidden="true" :is="mode === 'edit' ? Save : Plus" />
          <span>{{ submitLabel }}</span>
        </Button>
      </CardFooter>
    </form>
  </Card>
</template>

<script setup lang="ts">
  import type { AcceptableValue } from 'reka-ui';
  import { computed } from 'vue';
  import { FilePenLine, FolderPlus, Plus, RotateCcw, Save } from '@lucide/vue';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@sagrada-familia/ui/card';
  import { Input } from '@sagrada-familia/ui/input';
  import { Label } from '@sagrada-familia/ui/label';
  import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@sagrada-familia/ui/select';
  import CategoryImageUpload from '@/components/categories/CategoryImageUpload.vue';
  import CategorySeoSection from '@/components/categories/CategorySeoSection.vue';
  import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
  import { Textarea } from '@/components/ui/textarea';
  import type { CategoryFormMode, CategoryFormState } from '@/composables/useCategoriesPage';
  import { CATEGORY_DESCRIPTION_MAX_LENGTH, CATEGORY_EYEBROW_MAX_LENGTH, CATEGORY_NAME_MAX_LENGTH, CATEGORY_SLUG_MAX_LENGTH, type AdminCategory } from '@/data/categories';

  const NONE_PARENT_VALUE = '__none__';

  const props = defineProps<{
    mode: CategoryFormMode;
    form: CategoryFormState;
    isSlugManual: boolean;
    isTopLevel: boolean;
    canChangeParent: boolean;
    parentOptions: AdminCategory[];
    parentCategory: AdminCategory | null;
    errors: Record<string, string>;
  }>();

  const emit = defineEmits<{
    'update:field': [ field: keyof CategoryFormState, value: string | null ];
    updateSlugManual: [ value: string ];
    regenerateSlug: [];
    submit: [];
    resetForm: [];
    cancelEdit: [];
  }>();

  const parentSelectValue = computed<string>( () => {
    return props.form.parentId ?? NONE_PARENT_VALUE;
  } );

  const headerTitle = computed<string>( () => {
    if ( props.mode === 'edit' ) {
      return props.isTopLevel ? 'Editar Categoria' : 'Editar Subcategoria';
    }

    return props.isTopLevel ? 'Nova Categoria' : 'Nova Subcategoria';
  } );

  const submitLabel = computed<string>( () => {
    if ( props.mode === 'edit' ) {
      return 'Salvar alterações';
    }

    return props.isTopLevel ? 'Criar categoria' : 'Criar subcategoria';
  } );

  const slugPrefix = computed<string>( () => {
    if ( props.isTopLevel ) {
      return '/c/';
    }

    return `/c/${ props.parentCategory?.slug ?? 'categoria' }/`;
  } );

  const updateField = ( field: keyof CategoryFormState, value: string | null ) => {
    emit( 'update:field', field, value );
  };

  const handleParentChange = ( value: AcceptableValue ) => {
    if ( typeof value !== 'string' ) {
      return;
    }

    emit( 'update:field', 'parentId', value === NONE_PARENT_VALUE ? null : value );
  };

  const handleSecondaryAction = () => {
    if ( props.mode === 'edit' ) {
      emit( 'cancelEdit' );
    } else {
      emit( 'resetForm' );
    }
  };
</script>
