<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<script setup lang="ts">
  useHead( {
    titleTemplate: ( titleChunk ) => {
      return titleChunk ? `${ titleChunk } | Sagrada Família` : 'Sagrada Família | Artigos Religiosos';
    }
  } );
</script>
