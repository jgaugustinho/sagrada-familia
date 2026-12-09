<template>
  <Dialog :open="open" @update:open="handleOpenUpdate">
    <DialogContent class="sm:max-w-lg" v-if="targets && targets.length > 0">
      <DialogHeader class="pr-8">
        <DialogTitle>
          {{ dialogTitle }}
        </DialogTitle>

        <DialogDescription>
          Esta ação é permanente e não poderá ser desfeita.
        </DialogDescription>
      </DialogHeader>

      <div class="space-y-4 min-w-0">
        <!-- Selected Tags Summary -->
        <div class="rounded-xl border border-gold-light/35 bg-surface/45 p-3.5 space-y-2 text-xs">
          <div class="flex items-center justify-between gap-2">
            <p class="font-semibold uppercase tracking-[0.12em] text-muted-foreground text-[11px]">
              {{ targets.length === 1 ? 'Tag selecionada' : 'Tags selecionadas' }}
            </p>

            <span class="text-[11px] font-medium text-muted-foreground tabular-nums" v-if="targets.length > 1">
              {{ targets.length }} tags
            </span>
          </div>

          <ul class="space-y-1.5 max-h-56 overflow-y-auto pr-1 text-foreground">
            <li class="flex items-center justify-between gap-2" v-for="tag in targets" :key="tag.id">
              <div class="flex items-center gap-2 min-w-0">
                <span class="font-semibold truncate">{{ tag.name }}</span>

                <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold shrink-0" :class="TAG_GROUP_META[ tag.group ].badgeClass">
                  {{ TAG_GROUP_META[ tag.group ].label }}
                </Badge>
              </div>

              <span class="text-muted-foreground shrink-0 tabular-nums">
                {{ formatProductCount( tag.productCount ) }}
              </span>
            </li>
          </ul>
        </div>

        <!-- Non-Destructive Unlink Notice -->
        <div class="rounded-xl border border-gold-light/35 bg-surface/40 p-3 flex items-start gap-2.5 text-xs text-muted-foreground" v-if="affectedProductsCount > 0">
          <Info class="size-4 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />

          <p class="leading-relaxed">
            Os produtos vinculados <strong class="font-semibold text-foreground">não serão excluídos</strong>: eles permanecerão ativos no catálogo e apenas perderão o vínculo com {{ targets.length === 1 ? 'esta tag' : 'estas tags' }}.
          </p>
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" class="rounded-xl border-gold-light/50 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" :disabled="isDeleting" @click="closeDialog">
          Cancelar
        </Button>

        <Button type="button" variant="destructive" class="rounded-xl font-semibold shadow-warm-sm cursor-pointer" :disabled="isDeleting" @click="emit( 'confirm' )">
          {{ isDeleting ? 'Excluindo...' : 'Excluir' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { Info } from '@lucide/vue';
  import type { TagDto } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
  import { TAG_GROUP_META } from '@/lib/tag-groups';

  const props = defineProps<{
    open: boolean;
    targets: TagDto[] | null;
    isDeleting?: boolean;
  }>();

  const emit = defineEmits<{
    'update:open': [ value: boolean ];
    confirm: [];
  }>();

  const formatProductCount = ( count: number ): string => {
    return `${ count } ${ count === 1 ? 'produto' : 'produtos' }`;
  };

  const affectedProductsCount = computed<number>( () => {
    if ( !props.targets ) {
      return 0;
    }

    return props.targets.reduce( ( sum, tag ) => sum + tag.productCount, 0 );
  } );

  const dialogTitle = computed<string>( () => {
    if ( !props.targets || props.targets.length === 0 ) {
      return 'Excluir tags';
    }

    if ( props.targets.length === 1 ) {
      return `Excluir "${ props.targets[ 0 ]?.name }"?`;
    }

    return `Excluir ${ props.targets.length } tags selecionadas?`;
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
