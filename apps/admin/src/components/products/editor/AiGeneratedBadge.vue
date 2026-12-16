<template>
  <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold" :class="onDarkHeader ? 'border-gold-bright/45 bg-gold-bright/15 text-gold-bright' : 'border-primary/35 bg-primary/10 text-gold-dark'">
    <Sparkles class="size-2.5" aria-hidden="true" :class="onDarkHeader ? '' : 'text-primary'" />
    <span>Gerado por IA</span>
  </Badge>
</template>

<script setup lang="ts">
  import { Sparkles } from '@lucide/vue';
  import { Badge } from '@sagrada-familia/ui/badge';

  defineProps<{
    onDarkHeader?: boolean;
  }>();
</script>
