<template>
  <Dialog :open="open" @update:open="handleOpenUpdate">
    <DialogContent class="sm:max-w-lg" v-if="isLoading">
      <DialogHeader class="pr-8">
        <DialogTitle>
          Verificando impacto da exclusão...
        </DialogTitle>

        <DialogDescription>
          Aguarde enquanto conferimos os produtos e variações vinculados a esta seleção.
        </DialogDescription>
      </DialogHeader>
    </DialogContent>

    <DialogContent class="sm:max-w-lg" v-else-if="impact && targets.length > 0">
      <DialogHeader class="pr-8">
        <DialogTitle>
          {{ dialogTitle }}
        </DialogTitle>

        <DialogDescription>
          {{ dialogSubtitle }}
        </DialogDescription>
      </DialogHeader>

      <!-- Blocked by Product Variations State -->
      <div class="space-y-4 min-w-0" v-if="impact.blockedAttributes.length > 0">
        <div class="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 space-y-2.5 text-xs text-destructive">
          <div class="flex items-start gap-2.5">
            <ShieldAlert class="size-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p class="font-semibold leading-snug">
              {{ impact.blockedAttributes.length === 1 ? 'Este atributo está vinculado a variações de produtos ativos e não pode ser excluído.' : `${ impact.blockedAttributes.length } atributos selecionados estão vinculados a variações de produtos e não podem ser excluídos.` }}
            </p>
          </div>

          <ul class="space-y-2 max-h-56 overflow-y-auto pr-1">
            <li class="rounded-lg border border-destructive/25 bg-background/85 px-3 py-2 text-foreground space-y-1" v-for="blocked in impact.blockedAttributes" :key="blocked.id">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold truncate">{{ blocked.name }}</span>
                <span class="text-[11px] font-medium text-destructive shrink-0 tabular-nums">
                  {{ formatProductCount( blocked.variantProductCount ) }} com variação
                </span>
              </div>

              <ul class="space-y-0.5 text-[11px] text-muted-foreground" v-if="blocked.productsPreview.length > 0">
                <li class="truncate" v-for="prod in blocked.productsPreview" :key="prod.id">
                  &bull; {{ prod.name }}
                </li>
                <li class="font-medium text-foreground/80" v-if="blocked.variantProductCount > blocked.productsPreview.length">
                  + {{ blocked.variantProductCount - blocked.productsPreview.length }} outros produtos
                </li>
              </ul>
            </li>
          </ul>
        </div>

        <div class="rounded-xl border border-gold-light/35 bg-surface/40 p-3 flex items-start gap-2.5 text-xs text-muted-foreground">
          <Info class="size-4 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
          <p class="leading-relaxed">
            <strong class="font-semibold text-foreground">Como liberar a exclusão:</strong> abra os produtos listados acima, remova {{ impact.blockedAttributes.length === 1 ? 'este atributo das variações correspondentes' : 'esses atributos das variações correspondentes' }} e tente excluir novamente.
          </p>
        </div>
      </div>

      <!-- Deletable Summary & Impact Warning -->
      <div class="space-y-4 min-w-0" v-else>
        <div class="rounded-xl border border-gold-light/35 bg-surface/45 p-3.5 space-y-2 text-xs">
          <div class="flex items-center justify-between gap-2">
            <p class="font-semibold uppercase tracking-[0.12em] text-muted-foreground text-[11px]">
              {{ targets.length === 1 ? 'Atributo selecionado' : 'Atributos selecionados' }}
            </p>

            <span class="text-[11px] font-medium text-muted-foreground tabular-nums" v-if="targets.length > 1">
              {{ targets.length }} atributos
            </span>
          </div>

          <ul class="space-y-1.5 max-h-56 overflow-y-auto pr-1 text-foreground">
            <li class="flex items-center justify-between gap-2" v-for="attr in targets" :key="attr.id">
              <div class="flex items-center gap-2 min-w-0">
                <span class="font-semibold truncate">{{ attr.name }}</span>

                <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold shrink-0" :class="ATTRIBUTE_TYPE_META[ attr.type ].badgeClass">
                  {{ ATTRIBUTE_TYPE_META[ attr.type ].label }}
                </Badge>
              </div>

              <span class="text-muted-foreground shrink-0 tabular-nums">
                {{ formatProductCount( attr.productCount ) }}
              </span>
            </li>
          </ul>
        </div>

        <div class="rounded-xl border border-amber-600/35 bg-amber-500/10 p-3.5 flex items-start gap-2.5 text-xs text-amber-950" v-if="impact.affectedProductAttributesCount > 0">
          <AlertTriangle class="size-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p class="leading-relaxed">
            <strong class="font-semibold tabular-nums">{{ formatProductCount( impact.affectedProductAttributesCount ) }}</strong>
            {{ impact.affectedProductAttributesCount === 1 ? 'possui vínculo com esta seleção.' : 'possuem vínculo com esta seleção.' }}
            Os produtos <strong class="font-semibold">não serão excluídos</strong>: permanecerão ativos no catálogo e apenas perderão a especificação/filtro correspondente.
          </p>
        </div>
      </div>

      <DialogFooter>
        <template v-if="impact.blockedAttributes.length > 0">
          <Button type="button" variant="outline" class="rounded-xl border-gold-light/50 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="closeDialog">
            Fechar
          </Button>

          <Button type="button" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm cursor-pointer" v-if="impact.deletableIds.length > 0" @click="emit( 'removeBlocked' )">
            Continuar apenas com {{ impact.deletableIds.length === 1 ? '1 permitido' : `os ${ impact.deletableIds.length } permitidos` }}
          </Button>
        </template>

        <template v-else>
          <Button type="button" variant="outline" class="rounded-xl border-gold-light/50 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" :disabled="isDeleting" @click="closeDialog">
            Cancelar
          </Button>

          <Button type="button" variant="destructive" class="rounded-xl font-semibold shadow-warm-sm cursor-pointer" :disabled="isDeleting" @click="emit( 'confirm' )">
            {{ isDeleting ? 'Excluindo...' : 'Excluir' }}
          </Button>
        </template>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { AlertTriangle, Info, ShieldAlert } from '@lucide/vue';
  import type { AttributeDeletionImpactDto, AttributeDto } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
  import { ATTRIBUTE_TYPE_META } from '@/lib/attribute-types';

  const props = defineProps<{
    open: boolean;
    targets: AttributeDto[];
    impact: AttributeDeletionImpactDto | null;
    isLoading?: boolean;
    isDeleting?: boolean;
  }>();

  const emit = defineEmits<{
    'update:open': [ value: boolean ];
    removeBlocked: [];
    confirm: [];
  }>();

  const formatProductCount = ( count: number ): string => {
    return `${ count } ${ count === 1 ? 'produto' : 'produtos' }`;
  };

  const dialogTitle = computed<string>( () => {
    if ( props.impact && props.impact.blockedAttributes.length > 0 ) {
      if ( props.targets.length === 1 ) {
        return `Não é possível excluir "${ props.targets[ 0 ]?.name }"`;
      }

      return 'Exclusão bloqueada por variações';
    }

    if ( props.targets.length === 1 ) {
      return `Excluir "${ props.targets[ 0 ]?.name }"?`;
    }

    return `Excluir ${ props.targets.length } atributos selecionados?`;
  } );

  const dialogSubtitle = computed<string>( () => {
    if ( props.impact && props.impact.blockedAttributes.length > 0 ) {
      return 'Atributos utilizados em variações de produtos não podem ser removidos diretamente.';
    }

    return 'Esta ação é permanente e não poderá ser desfeita.';
  } );

  const handleOpenUpdate = ( nextOpen: boolean ) => {
    if ( !nextOpen && !props.isDeleting ) {
      emit( 'update:open', false );
    }
  };

  const closeDialog = () => {
    if ( !props.isDeleting ) {
      emit( 'update:open', false );
    }
  };
</script>
