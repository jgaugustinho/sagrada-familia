<template>
  <div class="relative" :class="compact ? 'space-y-3' : 'space-y-5'" @dragenter.prevent="handleContainerDragEnter" @dragover.prevent="handleContainerDragOver" @dragleave="handleContainerDragLeave" @drop.prevent="handleContainerDrop">
    <input type="file" accept="image/*" multiple class="sr-only" ref="fileInputRef" @change="handleFileInputChange" />

    <!-- Subtle File-Drop Overlay When Gallery Already Has Images -->
    <div class="pointer-events-none absolute inset-0 z-20 rounded-2xl border-2 border-dashed border-primary bg-background/85 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 text-center p-4" v-if="images.length > 0 && isFileDragOver">
      <span class="size-10 rounded-xl bg-primary/15 border border-gold-light/50 text-gold-dark flex items-center justify-center" aria-hidden="true">
        <UploadCloud class="size-5" />
      </span>

      <p class="text-sm font-semibold text-foreground">
        {{ dropOverlayLabel }}
      </p>
    </div>

    <!-- Full Drag-and-Drop Multi-Upload Dropzone (Only When Gallery Is Empty) -->
    <div role="button" tabindex="0" aria-label="Enviar imagens por arraste ou clique" class="rounded-2xl border-2 border-dashed text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" v-if="images.length === 0" :class="[ compact ? 'px-4 py-4' : 'px-5 py-6', isFileDragOver ? 'border-primary bg-primary/[0.08]' : 'border-gold-light/55 bg-background/70 hover:border-primary/70 hover:bg-surface/40' ]" @click="triggerFilePicker" @keydown.enter.prevent="triggerFilePicker" @keydown.space.prevent="triggerFilePicker">
      <div class="mx-auto max-w-md space-y-2">
        <span class="mx-auto size-10 rounded-2xl bg-primary/10 border border-gold-light/45 text-gold-dark flex items-center justify-center shadow-warm-sm" aria-hidden="true">
          <UploadCloud class="size-5" />
        </span>

        <p class="text-sm font-semibold text-foreground">
          {{ emptyTitle }}
        </p>

        <p class="text-xs text-muted-foreground leading-relaxed">
          {{ emptyDescription }}
        </p>
      </div>
    </div>

    <!-- Validation Error -->
    <p class="text-xs font-medium text-destructive" v-if="error">
      {{ error }}
    </p>

    <!-- Reorderable 1:1 Image Cards Grid -->
    <TooltipProvider v-if="images.length > 0" :delay-duration="250">
      <TransitionGroup tag="ul" name="gallery-sort" :class="compact ? 'grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(124px,1fr))] gap-2.5' : 'grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3'" :aria-label="gridAriaLabel">
        <li draggable="true" class="group rounded-2xl border bg-background/95 p-1.5 space-y-1.5 transition-colors shadow-warm-sm cursor-grab active:cursor-grabbing" v-for="img in images" :key="img.id" :class="[ draggingImageId === img.id ? 'opacity-45 border-primary border-dashed ring-2 ring-primary/35 cursor-grabbing' : img.id === coverImageId ? 'border-primary/70' : 'border-gold-light/40 hover:border-gold-light' ]" @dragstart="handleCardDragStart( img.id, $event )" @dragover.prevent="handleCardDragOver( img.id, $event )" @drop.prevent="handleCardDrop( img.id, $event )" @dragend="handleCardDragEnd">
          <!-- Square Thumbnail + Badges + Drag Handle -->
          <div class="relative aspect-square rounded-xl overflow-hidden border border-gold-light/25 bg-white">
            <img class="size-full object-cover select-none" draggable="false" :src="img.url" :alt="img.alt || productName || 'Imagem do produto'" />

            <!-- Top Badges -->
            <div class="absolute top-1.5 left-1.5 right-1.5 flex flex-wrap items-start justify-between gap-1 pointer-events-none">
              <Badge class="rounded-full bg-primary text-primary-foreground px-2 py-0.5 text-[10px] font-semibold shadow-warm-sm" v-if="img.id === coverImageId">
                <Star class="size-2.5 fill-current" aria-hidden="true" />
                {{ coverBadgeLabel }}
              </Badge>

              <span class="ml-auto inline-flex items-center justify-center size-6 rounded-lg bg-dark-deep/70 text-background backdrop-blur-sm opacity-80 group-hover:opacity-100" aria-hidden="true">
                <GripVertical class="size-3.5" />
              </span>
            </div>

            <!-- Bottom Status Badges -->
            <div class="absolute bottom-1.5 left-1.5 right-1.5 flex flex-wrap items-center gap-1 pointer-events-none" v-if="img.backgroundRemoved">
              <Badge variant="outline" class="rounded-full border-gold-light/70 bg-white/95 px-1.5 py-0 text-[9px] font-semibold text-gold-dark shadow-warm-sm">
                Fundo branco
              </Badge>
            </div>
          </div>

          <!-- Per-Image Quick Actions -->
          <div class="flex items-center justify-between gap-1">
            <div class="flex items-center gap-0.5">
              <Tooltip v-if="img.id !== coverImageId">
                <TooltipTrigger :as-child="true">
                  <button type="button" class="inline-flex items-center justify-center size-6 rounded-lg text-muted-foreground hover:text-gold-dark hover:bg-surface transition-colors cursor-pointer" :aria-label="setAsCoverLabel" @click="setAsCover( img.id )">
                    <Star class="size-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>

                <TooltipContent side="bottom">{{ setAsCoverLabel }}</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger :as-child="true">
                  <button type="button" aria-label="Re-recortar imagem em 1:1" class="inline-flex items-center justify-center size-6 rounded-lg text-muted-foreground hover:text-gold-dark hover:bg-surface transition-colors cursor-pointer" @click="openRecropForImage( img )">
                    <Crop class="size-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>

                <TooltipContent side="bottom">Re-recortar 1:1</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger :as-child="true">
                  <span tabindex="0" class="inline-flex rounded-lg cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <button type="button" disabled aria-label="Aplicar fundo branco (em breve)" class="pointer-events-none inline-flex items-center justify-center size-6 rounded-lg text-muted-foreground opacity-45">
                      <Wand2 class="size-3.5" aria-hidden="true" />
                    </button>
                  </span>
                </TooltipTrigger>

                <TooltipContent side="bottom">
                  Remoção de fundo branco disponível em breve
                </TooltipContent>
              </Tooltip>
            </div>

            <Tooltip>
              <TooltipTrigger :as-child="true">
                <button type="button" aria-label="Excluir imagem" class="inline-flex items-center justify-center size-6 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer" @click="removeImage( img.id )">
                  <Trash2 class="size-3.5" aria-hidden="true" />
                </button>
              </TooltipTrigger>

              <TooltipContent side="bottom">Excluir foto</TooltipContent>
            </Tooltip>
          </div>
        </li>

        <!-- Compact Inline Add Tile When Images Already Exist -->
        <li class="flex" key="__add-photo-tile__">
          <button type="button" aria-label="Adicionar mais fotos à galeria" class="w-full h-full rounded-2xl border-2 border-dashed border-gold-light/55 bg-background/60 hover:border-primary hover:bg-surface/45 transition-colors flex flex-col items-center justify-center gap-2 p-3 text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" :class="compact ? 'min-h-[120px]' : 'min-h-[140px]'" @click="triggerFilePicker">
            <span class="size-9 rounded-xl bg-primary/10 border border-gold-light/45 text-gold-dark flex items-center justify-center" aria-hidden="true">
              <ImagePlus class="size-4" />
            </span>

            <span class="text-xs font-semibold text-foreground">
              Adicionar foto
            </span>

            <span class="text-[11px] text-muted-foreground leading-snug">
              Clique ou arraste
            </span>
          </button>
        </li>
      </TransitionGroup>
    </TooltipProvider>

    <p class="text-[11px] text-muted-foreground" v-if="images.length > 0">
      {{ helperText }}
    </p>

    <!-- 1:1 Interactive Crop & White Background Dialog -->
    <ProductImageCropDialog :open="cropDialogOpen" :items="cropQueue" @update:open="handleCropDialogOpenChange" @complete="handleCropComplete" />
  </div>
</template>

<script setup lang="ts">
  import { computed, onBeforeUnmount, ref } from 'vue';
  import { Crop, GripVertical, ImagePlus, Star, Trash2, UploadCloud, Wand2 } from '@lucide/vue';
  import { toast } from 'vue-sonner';
  import { Badge } from '@sagrada-familia/ui/badge';
  import ProductImageCropDialog, { type CropQueueItem, type CroppedImageResult } from '@/components/products/editor/ProductImageCropDialog.vue';
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
  import type { ProductEditorImageItem } from '@/lib/product-editor';

  const props = withDefaults( defineProps<{
    images: ProductEditorImageItem[];
    productName: string;
    targetVariantKey?: string | null;
    prependNewUploads?: boolean;
    coverBadgeLabel?: string;
    setAsCoverLabel?: string;
    emptyTitle?: string;
    emptyDescription?: string;
    dropOverlayLabel?: string;
    helperText?: string;
    gridAriaLabel?: string;
    compact?: boolean;
    error?: string;
  }>(), {
    targetVariantKey: null,
    prependNewUploads: false,
    coverBadgeLabel: 'Capa',
    setAsCoverLabel: 'Definir como capa',
    emptyTitle: 'Arraste suas fotos aqui ou clique para selecionar',
    emptyDescription: 'Upload múltiplo com recorte quadrado 1:1 imediato e opção de fundo branco. A 1ª foto será a capa.',
    dropOverlayLabel: 'Solte as fotos aqui para adicionar à galeria',
    helperText: 'Arraste os cards para reordenar • A 1ª foto será a capa • Recorte 1:1 disponível em cada imagem.',
    gridAriaLabel: 'Imagens do produto',
    compact: false,
    error: undefined
  } );

  const emit = defineEmits<{
    'update:images': [ images: ProductEditorImageItem[] ];
  }>();

  const fileInputRef = ref<HTMLInputElement | null>( null );
  const isFileDragOver = ref<boolean>( false );
  const draggingImageId = ref<string | null>( null );
  let lastLiveSwapAt = 0;

  const cropDialogOpen = ref<boolean>( false );
  const cropQueue = ref<CropQueueItem[]>( [] );
  const pendingObjectUrls = ref<string[]>( [] );

  const revokePendingObjectUrls = () => {
    for ( const url of pendingObjectUrls.value ) {
      URL.revokeObjectURL( url );
    }
    pendingObjectUrls.value = [];
  };

  onBeforeUnmount( () => {
    revokePendingObjectUrls();
  } );

  const coverImageId = computed<string | null>( () => {
    return props.images[ 0 ]?.id ?? null;
  } );

  const triggerFilePicker = () => {
    fileInputRef.value?.click();
  };

  defineExpose( {
    triggerFilePicker
  } );

  const enqueueImageFiles = ( fileList: FileList | File[] ) => {
    const validFiles = Array.from( fileList ).filter( ( file ) => file.type.startsWith( 'image/' ) );
    if ( validFiles.length === 0 ) {
      toast.error( 'Selecione apenas arquivos de imagem válidos' );
      return;
    }

    revokePendingObjectUrls();
    const objectUrls: string[] = [];

    cropQueue.value = validFiles.map( ( file, index ) => {
      const objectUrl = URL.createObjectURL( file );
      objectUrls.push( objectUrl );
      return {
        id: `crop-${ Date.now() }-${ index }`,
        sourceUrl: objectUrl,
        fileName: file.name,
        backgroundRemoved: false,
        targetVariantId: props.targetVariantKey ?? null
      };
    } );

    pendingObjectUrls.value = objectUrls;
    cropDialogOpen.value = true;
  };

  const handleFileInputChange = ( event: Event ) => {
    const input = event.target as HTMLInputElement;
    if ( input.files && input.files.length > 0 ) {
      enqueueImageFiles( input.files );
    }
    input.value = '';
  };

  const hasDroppedFiles = ( event: DragEvent ): boolean => {
    return Boolean( event.dataTransfer?.types && Array.from( event.dataTransfer.types ).includes( 'Files' ) );
  };

  const handleContainerDragEnter = ( event: DragEvent ) => {
    if ( hasDroppedFiles( event ) && !draggingImageId.value ) {
      isFileDragOver.value = true;
    }
  };

  const handleContainerDragOver = ( event: DragEvent ) => {
    if ( hasDroppedFiles( event ) && !draggingImageId.value ) {
      isFileDragOver.value = true;
    }
  };

  const handleContainerDragLeave = ( event: DragEvent ) => {
    const currentTarget = event.currentTarget as HTMLElement | null;
    const related = event.relatedTarget as Node | null;
    if ( currentTarget && related && currentTarget.contains( related ) ) {
      return;
    }

    isFileDragOver.value = false;
  };

  const handleContainerDrop = ( event: DragEvent ) => {
    isFileDragOver.value = false;
    if ( draggingImageId.value ) {
      return;
    }

    if ( event.dataTransfer?.files && event.dataTransfer.files.length > 0 ) {
      enqueueImageFiles( event.dataTransfer.files );
    }
  };

  const openRecropForImage = ( image: ProductEditorImageItem ) => {
    revokePendingObjectUrls();
    cropQueue.value = [
      {
        id: `recrop-${ image.id }`,
        sourceUrl: image.url,
        fileName: image.alt || props.productName || 'imagem-produto',
        backgroundRemoved: image.backgroundRemoved,
        existingImageId: image.id,
        targetVariantId: image.variantKey
      }
    ];
    cropDialogOpen.value = true;
  };

  const handleCropComplete = ( results: CroppedImageResult[] ) => {
    let nextImages = [ ...props.images ];
    const createdImages: ProductEditorImageItem[] = [];

    for ( const [ index, result ] of results.entries() ) {
      if ( result.existingImageId ) {
        nextImages = nextImages.map( ( img ) => (
          img.id === result.existingImageId
            ? { ...img, url: result.url, backgroundRemoved: result.backgroundRemoved }
            : img
        ) );
        continue;
      }

      createdImages.push( {
        id: `img-${ Date.now() }-${ index }-${ Math.random().toString( 36 ).slice( 2, 7 ) }`,
        url: result.url,
        alt: props.productName.trim() || result.alt,
        backgroundRemoved: result.backgroundRemoved,
        variantKey: result.targetVariantId ?? props.targetVariantKey ?? null
      } );
    }

    if ( createdImages.length > 0 ) {
      nextImages = props.prependNewUploads
        ? [ ...createdImages, ...nextImages ]
        : [ ...nextImages, ...createdImages ];
    }

    emit( 'update:images', nextImages );
    revokePendingObjectUrls();
    cropQueue.value = [];
  };

  const handleCropDialogOpenChange = ( nextOpen: boolean ) => {
    cropDialogOpen.value = nextOpen;
    if ( !nextOpen ) {
      revokePendingObjectUrls();
      cropQueue.value = [];
    }
  };

  const setAsCover = ( imageId: string ) => {
    const target = props.images.find( ( img ) => img.id === imageId );
    if ( !target ) {
      return;
    }

    const others = props.images.filter( ( img ) => img.id !== imageId );
    emit( 'update:images', [ target, ...others ] );
  };

  const removeImage = ( imageId: string ) => {
    emit( 'update:images', props.images.filter( ( img ) => img.id !== imageId ) );
  };

  // Internal card drag-and-drop live reordering
  const handleCardDragStart = ( imageId: string, event: DragEvent ) => {
    draggingImageId.value = imageId;
    lastLiveSwapAt = 0;
    if ( event.dataTransfer ) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData( 'text/plain', imageId );
    }
  };

  const handleCardDragOver = ( targetId: string, event: DragEvent ) => {
    if ( hasDroppedFiles( event ) ) {
      return;
    }

    const sourceId = draggingImageId.value;
    if ( !sourceId || sourceId === targetId ) {
      return;
    }

    if ( event.dataTransfer ) {
      event.dataTransfer.dropEffect = 'move';
    }

    const now = performance.now();
    if ( now - lastLiveSwapAt < 140 ) {
      return;
    }

    const fromIndex = props.images.findIndex( ( img ) => img.id === sourceId );
    const toIndex = props.images.findIndex( ( img ) => img.id === targetId );
    if ( fromIndex === -1 || toIndex === -1 || fromIndex === toIndex ) {
      return;
    }

    const nextImages = [ ...props.images ];
    const [ moved ] = nextImages.splice( fromIndex, 1 );
    if ( moved ) {
      nextImages.splice( toIndex, 0, moved );
      lastLiveSwapAt = now;
      emit( 'update:images', nextImages );
    }
  };

  const handleCardDrop = ( _targetId: string, event: DragEvent ) => {
    if ( hasDroppedFiles( event ) ) {
      return;
    }

    draggingImageId.value = null;
  };

  const handleCardDragEnd = () => {
    draggingImageId.value = null;
  };
</script>

<style scoped>
  .gallery-sort-move {
    transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  @media (prefers-reduced-motion: reduce) {
    .gallery-sort-move {
      transition: none;
    }
  }
</style>
