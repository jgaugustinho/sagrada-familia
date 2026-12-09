<template>
  <Dialog :open="open" @update:open="handleOpenUpdate">
    <DialogContent class="sm:max-w-lg" v-if="isLoading">
      <DialogHeader class="pr-8">
        <DialogTitle>
          Verificando produtos afetados...
        </DialogTitle>

        <DialogDescription>
          Aguarde enquanto conferimos quantos produtos serão impactados por esta alteração.
        </DialogDescription>
      </DialogHeader>
    </DialogContent>

    <DialogContent class="sm:max-w-lg" v-else-if="context && context.impact">
      <DialogHeader class="pr-8">
        <DialogTitle>
          {{ isBlocked ? 'Alteração bloqueada por variações' : `Confirmar alterações em "${ context.original.name }"?` }}
        </DialogTitle>

        <DialogDescription>
          {{ isBlocked ? 'Uma ou mais opções removidas passaram a ser usadas por variações.' : 'Revise o impacto nos produtos vinculados antes de aplicar as alterações.' }}
        </DialogDescription>
      </DialogHeader>

      <!-- Concurrent Variant Lock Error State -->
      <div class="space-y-4 min-w-0" v-if="isBlocked">
        <div class="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 space-y-2.5 text-xs text-destructive">
          <div class="flex items-start gap-2.5">
            <ShieldAlert class="size-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p class="font-semibold leading-snug">
              As opções abaixo estão em uso por variações de produto e não podem ser removidas:
            </p>
          </div>

          <ul class="space-y-2 max-h-52 overflow-y-auto pr-1">
            <li class="rounded-lg border border-destructive/25 bg-background/85 px-3 py-2 text-foreground space-y-1" v-for="blocked in context.impact.blockedVariantValues" :key="blocked.value">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold truncate">{{ blocked.value }}</span>
                <span class="text-[11px] font-medium text-destructive shrink-0 tabular-nums">
                  {{ formatProductCount( blocked.variantProductCount ) }}
                </span>
              </div>

              <ul class="space-y-0.5 text-[11px] text-muted-foreground" v-if="blocked.productsPreview.length > 0">
                <li class="truncate" v-for="prod in blocked.productsPreview" :key="prod.id">
                  &bull; {{ prod.name }}
                </li>
              </ul>
            </li>
          </ul>
        </div>

        <div class="rounded-xl border border-gold-light/35 bg-surface/40 p-3 flex items-start gap-2.5 text-xs text-muted-foreground">
          <Info class="size-4 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
          <p class="leading-relaxed">
            Mantenha essas opções no atributo ou remova-as primeiro das variações dos produtos listados.
          </p>
        </div>
      </div>

      <!-- Affected Products Confirmation Summary -->
      <div class="space-y-4 min-w-0" v-else>
        <div class="rounded-xl border border-amber-600/35 bg-amber-500/10 p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
          <AlertTriangle class="size-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />

          <div class="space-y-1 min-w-0">
            <p class="font-semibold leading-snug">
              Esta alteração afetará <span class="tabular-nums">{{ formatProductCount( context.impact.affectedProductsCount ) }}</span>.
            </p>

            <p class="text-[11px] text-amber-900/90 leading-relaxed">
              {{ breakdownText }}
            </p>
          </div>
        </div>

        <div class="rounded-xl border border-gold-light/35 bg-surface/45 p-3.5 space-y-2 text-xs" v-if="context.changes.length > 0">
          <p class="font-semibold uppercase tracking-[0.12em] text-muted-foreground text-[11px]">
            Resumo das alterações
          </p>

          <ul class="space-y-1.5 text-foreground">
            <li class="flex flex-col gap-0.5" v-for="change in context.changes" :key="change.label">
              <span class="font-semibold">{{ change.label }}</span>
              <span class="text-muted-foreground break-words">{{ change.detail }}</span>
            </li>
          </ul>
        </div>

        <p class="text-xs text-muted-foreground leading-relaxed" v-else>
          Nenhuma alteração nos campos foi detectada, mas o atributo está vinculado a {{ formatProductCount( context.impact.affectedProductsCount ) }}.
        </p>

        <div class="rounded-xl border border-destructive/35 bg-destructive/10 p-3 flex items-start gap-2.5 text-xs text-destructive" v-if="context.impact.productsLosingValuesCount > 0">
          <Info class="size-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p class="leading-relaxed">
            <strong class="font-semibold tabular-nums">{{ formatProductCount( context.impact.productsLosingValuesCount ) }}</strong>
            {{ context.impact.productsLosingValuesCount === 1 ? 'terá as opções removidas retiradas da ficha/filtro.' : 'terão as opções removidas retiradas da ficha/filtro.' }}
          </p>
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" class="rounded-xl border-gold-light/50 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" :disabled="isSubmitting" @click="closeDialog">
          {{ isBlocked ? 'Fechar e revisar' : 'Cancelar' }}
        </Button>

        <Button type="button" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm cursor-pointer" v-if="!isBlocked" :disabled="isSubmitting" @click="emit( 'confirm' )">
          {{ isSubmitting ? 'Salvando...' : 'Confirmar alterações' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { AlertTriangle, Info, ShieldAlert } from '@lucide/vue';
  import { Button } from '@sagrada-familia/ui/button';
  import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
  import type { PendingAttributeUpdateContext } from '@/composables/useAttributesPage';

  const props = defineProps<{
    open: boolean;
    context: PendingAttributeUpdateContext | null;
    isLoading?: boolean;
    isSubmitting?: boolean;
  }>();

  const emit = defineEmits<{
    'update:open': [ value: boolean ];
    confirm: [];
  }>();

  const formatProductCount = ( count: number ): string => {
    return `${ count } ${ count === 1 ? 'produto' : 'produtos' }`;
  };

  const isBlocked = computed<boolean>( () => {
    return ( props.context?.impact?.blockedVariantValues.length ?? 0 ) > 0;
  } );

  const breakdownText = computed<string>( () => {
    const impact = props.context?.impact;
    if ( !impact ) {
      return '';
    }

    const parts: string[] = [];
    if ( impact.productAttributeCount > 0 ) {
      parts.push( `${ impact.productAttributeCount } na ficha técnica/filtros` );
    }
    if ( impact.variantProductCount > 0 ) {
      parts.push( `${ impact.variantProductCount } em variações` );
    }
    return parts.join( ' • ' );
  } );

  const handleOpenUpdate = ( nextOpen: boolean ) => {
    if ( !nextOpen && !props.isSubmitting ) {
      emit( 'update:open', false );
    }
  };

  const closeDialog = () => {
    if ( !props.isSubmitting ) {
      emit( 'update:open', false );
    }
  };
</script>
