<template>
  <input data-slot="input-group-control" :class="cn( 'h-full w-full min-w-0 flex-1 bg-transparent px-3 py-1 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none disabled:cursor-not-allowed', props.class )" :value="modelValue" @input="modelValue = ( $event.target as HTMLInputElement ).value" />
</template>

<script setup lang="ts">
  import type { HTMLAttributes } from 'vue';
  import { cn } from 'cn';

  const props = defineProps<{
    class?: HTMLAttributes[ 'class' ];
  }>();

  const modelValue = defineModel<string>( { default: '' } );
</script>
