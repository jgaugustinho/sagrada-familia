<template>
  <tr data-slot="table-row" :class="cn( 'border-b border-gold-light/20 transition-colors hover:bg-surface/60 data-[state=selected]:bg-primary/10 data-[state=selected]:hover:bg-primary/10', props.class )">
    <slot />
  </tr>
</template>

<script setup lang="ts">
  import type { HTMLAttributes } from 'vue';
  import { cn } from 'cn';

  const props = defineProps<{
    class?: HTMLAttributes[ 'class' ];
  }>();
</script>
