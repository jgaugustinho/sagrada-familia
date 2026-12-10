<template>
  <Card id="section-gallery" class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0 overflow-hidden">
    <CardHeader class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gold-light/25 bg-dark text-background px-6 py-3.5">
      <div class="flex items-center gap-3 min-w-0">
        <span class="size-8 rounded-xl bg-gold-bright/15 border border-gold-bright/35 text-gold-bright flex items-center justify-center shrink-0" aria-hidden="true">
          <Images class="size-4" />
        </span>

        <CardTitle class="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-snug text-background truncate">
          Galeria de Imagens
        </CardTitle>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <Badge variant="outline" class="rounded-full border-gold-bright/35 bg-background/10 px-2.5 py-0.5 text-[11px] font-semibold text-background tabular-nums">
          {{ sharedImages.length }} {{ sharedImages.length === 1 ? 'foto' : 'fotos' }}
        </Badge>

        <Button type="button" variant="outline" size="sm" class="h-8 rounded-xl border-gold-bright/40 bg-background/10 text-background hover:bg-background/20 hover:text-background text-xs font-semibold cursor-pointer" @click="triggerFilePicker">
          <ImagePlus class="size-3.5 text-gold-bright" aria-hidden="true" />
          <span>Adicionar fotos</span>
        </Button>
      </div>
    </CardHeader>

    <CardContent class="p-6">
      <ProductGalleryGrid empty-title="Arraste as fotos gerais do produto aqui ou clique para selecionar" empty-description="Upload múltiplo com recorte quadrado 1:1 imediato e opção de fundo branco. A 1ª foto será a capa do produto." helper-text="Arraste os cards para reordenar • A 1ª foto será a capa • Recorte 1:1 disponível em cada imagem." :images="sharedImages" :product-name="productName" :target-variant-key="null" :error="error" ref="galleryGridRef" @update:images="handleSharedImagesUpdate" />
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { ImagePlus, Images } from '@lucide/vue';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Card, CardContent, CardHeader, CardTitle } from '@sagrada-familia/ui/card';
  import ProductGalleryGrid from '@/components/products/editor/ProductGalleryGrid.vue';
  import type { ProductEditorImageItem } from '@/lib/product-editor';

  const props = defineProps<{
    images: ProductEditorImageItem[];
    productName: string;
    error?: string;
  }>();

  const emit = defineEmits<{
    'update:images': [ images: ProductEditorImageItem[] ];
  }>();

  const galleryGridRef = ref<InstanceType<typeof ProductGalleryGrid> | null>( null );

  const sharedImages = computed<ProductEditorImageItem[]>( () => {
    return props.images.filter( ( img ) => img.variantKey === null );
  } );

  const triggerFilePicker = () => {
    galleryGridRef.value?.triggerFilePicker();
  };

  const handleSharedImagesUpdate = ( nextShared: ProductEditorImageItem[] ) => {
    const variantImages = props.images.filter( ( img ) => img.variantKey !== null );
    emit( 'update:images', [ ...nextShared, ...variantImages ] );
  };
</script>
