<template>
  <textarea data-slot="textarea" v-model="modelValue" :class="cn( 'flex min-h-[88px] w-full rounded-xl border border-gold-light/50 bg-background px-3.5 py-2.5 text-sm text-foreground shadow-warm-sm transition-colors placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-50', props.class )" />
</template>

<script setup lang="ts">
  import type { HTMLAttributes } from 'vue';
  import { cn } from 'cn';

  const props = defineProps<{
    class?: HTMLAttributes[ 'class' ];
  }>();

  const modelValue = defineModel<string>( { default: '' } );
</script>
