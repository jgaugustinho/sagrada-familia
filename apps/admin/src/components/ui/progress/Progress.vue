<template>
  <ProgressRoot data-slot="progress" v-bind="delegatedProps" :class="cn( 'relative h-2.5 w-full overflow-hidden rounded-full border border-gold-light/30 bg-surface', props.class )">
    <ProgressIndicator data-slot="progress-indicator" class="h-full w-full flex-1 rounded-full bg-primary transition-transform duration-300 ease-out motion-reduce:transition-none" :style="indicatorStyle" />
  </ProgressRoot>
</template>

<script setup lang="ts">
  import type { ProgressRootProps } from 'reka-ui';
  import type { HTMLAttributes } from 'vue';
  import { computed } from 'vue';
  import { ProgressIndicator, ProgressRoot } from 'reka-ui';
  import { cn } from 'cn';

  const props = withDefaults( defineProps<ProgressRootProps & { class?: HTMLAttributes[ 'class' ] }>(), {
    modelValue: 0
  } );

  const delegatedProps = computed( () => {
    const { class: _, ...delegated } = props;
    return delegated;
  } );

  const indicatorStyle = computed( () => {
    const percent = ( ( props.modelValue ?? 0 ) / ( props.max ?? 100 ) ) * 100;
    const clampedPercent = Math.min( 100, Math.max( 0, percent ) );
    return { transform: `translateX(-${ 100 - clampedPercent }%)` };
  } );
</script>
