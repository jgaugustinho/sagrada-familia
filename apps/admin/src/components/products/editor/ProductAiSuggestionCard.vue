<template>
  <section class="rounded-2xl border p-4 space-y-3 transition-colors motion-reduce:transition-none" :class="applied ? 'border-emerald-600/35 bg-emerald-500/[0.05]' : 'border-gold-light/40 bg-background/90'">
    <div class="flex flex-wrap items-center justify-between gap-2.5">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <span class="size-7 rounded-lg border flex items-center justify-center shrink-0" aria-hidden="true" :class="applied ? 'border-emerald-600/30 bg-emerald-500/10 text-emerald-700' : 'border-gold-light/45 bg-surface/65 text-gold-dark'">
          <component class="size-3.5" :is="icon" />
        </span>

        <h3 class="text-sm font-semibold text-foreground">
          {{ title }}
        </h3>

        <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold tabular-nums" v-if="metaLabel" :class="metaBadgeClass">
          {{ metaLabel }}
        </Badge>

        <Badge variant="outline" class="rounded-full border-amber-500/45 bg-amber-500/10 px-2 py-0 text-[10px] font-semibold text-amber-900" v-if="!applied && !unchanged && willOverwrite">
          Substituirá valor atual
        </Badge>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <Badge variant="outline" class="rounded-full border-emerald-600/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800" v-if="applied">
          <CheckCircle2 class="size-3" aria-hidden="true" />
          <span>Aplicado</span>
        </Badge>

        <Badge variant="outline" class="rounded-full border-gold-light/55 bg-surface/65 px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground" v-else-if="unchanged">
          Igual ao atual
        </Badge>

        <Button type="button" variant="outline" size="sm" class="h-8 rounded-xl border-gold-light/55 bg-card px-3 text-xs font-semibold text-foreground hover:border-primary hover:bg-surface hover:text-gold-dark cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed" v-else :disabled="!canAccept" @click="emit( 'accept' )">
          <Check class="size-3.5 text-primary" aria-hidden="true" />
          <span>Aceitar</span>
        </Button>
      </div>
    </div>

    <div class="text-sm text-foreground">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
  import type { Component } from 'vue';
  import { computed } from 'vue';
  import { Check, CheckCircle2 } from '@lucide/vue';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';

  const props = withDefaults( defineProps<{
    title: string;
    icon: Component;
    applied: boolean;
    willOverwrite: boolean;
    unchanged?: boolean;
    metaLabel?: string;
    metaTone?: 'default' | 'good' | 'warn';
    canAccept?: boolean;
  }>(), {
    unchanged: false,
    metaTone: 'default',
    canAccept: true
  } );

  const emit = defineEmits<{
    accept: [];
  }>();

  const metaBadgeClass = computed<string>( () => {
    if ( props.metaTone === 'good' ) {
      return 'border-emerald-600/30 bg-emerald-500/10 text-emerald-800';
    }

    if ( props.metaTone === 'warn' ) {
      return 'border-amber-500/45 bg-amber-500/10 text-amber-900';
    }

    return 'border-gold-light/55 bg-surface/65 text-muted-foreground';
  } );
</script>
