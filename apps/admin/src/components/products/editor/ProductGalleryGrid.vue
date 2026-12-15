<template>
  <div class="relative" :class="compact ? 'space-y-3' : 'space-y-5'" @dragenter.prevent="handleContainerDragEnter" @dragover.prevent="handleContainerDragOver" @dragleave="handleContainerDragLeave" @drop.prevent="handleContainerDrop">
    <input type="file" multiple class="sr-only" :accept="ACCEPTED_FILE_TYPES" ref="fileInputRef" @change="handleFileInputChange" />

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

    <!-- Reading Selected Photos Feedback -->
    <p role="status" class="flex items-center gap-1.5 text-xs font-medium text-gold-dark" v-if="isReading">
      <Loader2 class="size-3.5 animate-spin shrink-0" aria-hidden="true" />
      <span>Processando fotos selecionadas...</span>
    </p>

    <!-- Validation Error -->
    <p class="text-xs font-medium text-destructive" v-if="error">
      {{ error }}
    </p>

    <!-- Reorderable 1:1 Image Cards Grid -->
    <TooltipProvider v-if="images.length > 0" :delay-duration="250">
      <TransitionGroup tag="ul" name="gallery-sort" :class="compact ? 'grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(124px,1fr))] gap-2.5' : 'grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3'" :aria-label="gridAriaLabel">
        <li draggable="true" class="group rounded-2xl border bg-background/95 p-1.5 transition-colors shadow-warm-sm cursor-grab active:cursor-grabbing" v-for="img in images" :key="img.id" :class="getCardClass( img )" @dragstart="handleCardDragStart( img.id, $event )" @dragover.prevent="handleCardDragOver( img.id, $event )" @drop.prevent="handleCardDrop( img.id, $event )" @dragend="handleCardDragEnd">
          <!-- Square Thumbnail + Badges + Quick Actions -->
          <div class="relative aspect-square rounded-xl overflow-hidden border border-gold-light/25 bg-white">
            <img class="size-full object-cover select-none" draggable="false" :src="img.url" :alt="img.alt || productName || 'Imagem do produto'" />

            <!-- A div, not a button: a button would block dragging the card in some browsers -->
            <Tooltip :disabled="!getProblemDescription( img ) || draggingImageId !== null">
              <TooltipTrigger :as-child="true">
                <div role="button" tabindex="0" class="absolute inset-0 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" :aria-label="`Editar foto: ${ img.alt || nameSource }`" @click="openPhotoEditor( img )" @keydown.enter.prevent="openPhotoEditor( img )" @keydown.space.prevent="openPhotoEditor( img )" />
              </TooltipTrigger>

              <TooltipContent side="bottom" class="max-w-56 text-center">{{ getProblemDescription( img ) }}</TooltipContent>
            </Tooltip>

            <!-- Top: Cover Badge / Set as Cover + Delete -->
            <div class="pointer-events-none absolute top-1.5 left-1.5 right-1.5 flex items-start justify-between gap-1">
              <Badge class="rounded-full bg-primary text-primary-foreground px-2 py-0.5 text-[10px] font-semibold shadow-warm-sm" v-if="img.id === coverImageId">
                <Star class="size-2.5 fill-current" aria-hidden="true" />
                {{ coverBadgeLabel }}
              </Badge>

              <!-- Hidden instead of removed on the cover: unmounting an open tooltip re-renders the list twice and skips the move animation -->
              <Tooltip>
                <TooltipTrigger :as-child="true">
                  <button type="button" class="pointer-events-auto inline-flex items-center justify-center size-6 rounded-lg bg-dark-deep/70 text-background backdrop-blur-sm opacity-80 group-hover:opacity-100 hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer" v-show="img.id !== coverImageId" :aria-label="setAsCoverLabel" @click="setAsCover( img.id )">
                    <Star class="size-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>

                <TooltipContent side="bottom">{{ setAsCoverLabel }}</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger :as-child="true">
                  <button type="button" aria-label="Excluir foto" class="pointer-events-auto inline-flex items-center justify-center size-6 rounded-lg bg-dark-deep/70 text-background backdrop-blur-sm opacity-80 group-hover:opacity-100 hover:bg-destructive hover:text-destructive-foreground transition-colors cursor-pointer" @click="removeImage( img.id )">
                    <Trash2 class="size-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>

                <TooltipContent side="bottom">Excluir foto</TooltipContent>
              </Tooltip>
            </div>

            <!-- Bottom Status Badges -->
            <div class="absolute bottom-1.5 left-1.5 right-1.5 flex flex-wrap items-center gap-1 pointer-events-none">
              <Badge variant="outline" class="rounded-full px-1.5 py-0 text-[9px] font-semibold shadow-warm-sm" :class="getReadinessBadge( img ).class">
                <component class="size-2.5" aria-hidden="true" :is="getReadinessBadge( img ).icon" />
                {{ getReadinessBadge( img ).label }}
              </Badge>

              <Badge variant="outline" class="rounded-full border-amber-500/50 bg-amber-50 px-1.5 py-0 text-[9px] font-semibold text-amber-900 shadow-warm-sm" v-if="isLowResolutionImage( img )">
                Baixa resolução
              </Badge>
            </div>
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

    <!-- Crop, File Name & Alt Text -->
    <ProductImageEditorDialog :open="editorOpen" :target="editorTarget" @update:open="editorOpen = $event" @complete="handleEditorComplete" />
  </div>
</template>

<script setup lang="ts">
  import { computed, markRaw, onBeforeUnmount, ref, watch, type Component } from 'vue';
  import { AlertCircle, CheckCircle2, Crop, Image as ImageIcon, ImagePlus, Loader2, Star, Trash2, UploadCloud } from '@lucide/vue';
  import { toast } from 'vue-sonner';
  import { PRODUCT_IMAGE_ACCEPTED_MIME_TYPES, PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES, PRODUCT_IMAGE_MAX_SHARED_COUNT, PRODUCT_IMAGE_MIN_SOURCE_PX } from '@sagrada-familia/contracts';
  import { Badge } from '@sagrada-familia/ui/badge';
  import ProductImageEditorDialog, { type PhotoEditorResult, type PhotoEditorTarget } from '@/components/products/editor/ProductImageEditorDialog.vue';
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
  import { fetchProductImageOriginalApi } from '@/lib/media-api';
  import { buildAutoImageNames, getImageReadiness, getImagesNeedingCrop, isLowResolutionImage, isTooSmallImage, UNNAMED_PRODUCT_LABEL, type ProductEditorImageItem, type ProductImageReadiness } from '@/lib/product-editor';
  import { LOW_RESOLUTION_PX, readImagePreview, type ImageSize } from '@/lib/square-crop';

  const ACCEPTED_MIME_TYPES: readonly string[] = PRODUCT_IMAGE_ACCEPTED_MIME_TYPES;
  const ACCEPTED_FILE_TYPES = ACCEPTED_MIME_TYPES.join( ',' );
  const ACCEPTED_FORMATS_LABEL = 'JPG, PNG, WebP ou AVIF';
  const MAX_FILE_SIZE_LABEL = `${ PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES / ( 1024 * 1024 ) } MB`;

  const READINESS_BADGES: Record<ProductImageReadiness, { label: string; icon: Component; class: string }> = {
    'needs-crop': {
      label: 'Recortar',
      icon: Crop,
      class: 'border-amber-500 bg-amber-400 text-amber-950'
    },
    original: {
      label: 'Original',
      icon: ImageIcon,
      class: 'border-gold-light/70 bg-white/95 text-muted-foreground'
    },
    adjusted: {
      label: 'Ajustada',
      icon: CheckCircle2,
      class: 'border-emerald-600/30 bg-emerald-50 text-emerald-800'
    }
  };

  const TOO_SMALL_BADGE = {
    label: 'Pequena',
    icon: Crop,
    class: 'border-amber-500 bg-amber-400 text-amber-950'
  };

  interface ReadPhoto {
    file: File;
    size: ImageSize;
    preview: Blob;
  }

  const props = withDefaults( defineProps<{
    images: ProductEditorImageItem[];
    productName: string;
    maxImages?: number;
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
    maxImages: PRODUCT_IMAGE_MAX_SHARED_COUNT,
    targetVariantKey: null,
    prependNewUploads: false,
    coverBadgeLabel: 'Capa',
    setAsCoverLabel: 'Definir como capa',
    emptyTitle: 'Arraste suas fotos aqui ou clique para selecionar',
    emptyDescription: 'Selecione várias fotos de uma vez e depois clique em cada uma para ajustar o recorte 1:1. A 1ª foto será a capa.',
    dropOverlayLabel: 'Solte as fotos aqui para adicionar à galeria',
    helperText: 'Clique em uma foto para ajustar • Fotos não quadradas precisam de recorte antes de salvar • Arraste para reordenar • A 1ª foto será a capa.',
    gridAriaLabel: 'Imagens do produto',
    compact: false,
    error: undefined
  } );

  const emit = defineEmits<{
    'update:images': [ images: ProductEditorImageItem[] ];
    'update:reading': [ reading: boolean ];
  }>();

  const fileInputRef = ref<HTMLInputElement | null>( null );
  const isFileDragOver = ref<boolean>( false );
  const draggingImageId = ref<string | null>( null );
  const activeReadBatches = ref<number>( 0 );
  const isReading = computed<boolean>( () => activeReadBatches.value > 0 );
  let lastLiveSwapAt = 0;
  let isUnmounted = false;
  let readBatchQueue: Promise<void> = Promise.resolve();

  watch( isReading, ( reading ) => {
    emit( 'update:reading', reading );
  } );

  onBeforeUnmount( () => {
    isUnmounted = true;
    if ( isReading.value ) {
      emit( 'update:reading', false );
    }
  } );

  const editorOpen = ref<boolean>( false );
  // Kept after closing, so the dialog still has its content during the closing animation.
  const editorTarget = ref<PhotoEditorTarget | null>( null );

  const nameSource = computed<string>( () => props.productName.trim() || UNNAMED_PRODUCT_LABEL );

  const coverImageId = computed<string | null>( () => {
    return props.images[ 0 ]?.id ?? null;
  } );

  const getReadinessBadge = ( image: ProductEditorImageItem ) => {
    if ( image.uploadError ) {
      return { label: 'Falhou ao enviar', icon: AlertCircle, class: 'border-destructive/60 bg-destructive text-destructive-foreground' };
    }

    return isTooSmallImage( image ) ? TOO_SMALL_BADGE : READINESS_BADGES[ getImageReadiness( image ) ];
  };

  const getProblemDescription = ( image: ProductEditorImageItem ): string | null => {
    if ( image.uploadError ) {
      return image.uploadError;
    }

    if ( isTooSmallImage( image ) ) {
      return `Esta foto é menor que ${ PRODUCT_IMAGE_MIN_SOURCE_PX } px. Para usá-la, reduza o zoom no recorte e complete com margem branca ou substitua por outra.`;
    }

    if ( getImageReadiness( image ) === 'needs-crop' ) {
      return 'Esta foto precisa ser recortada antes de salvar. Clique para recortar.';
    }

    if ( isLowResolutionImage( image ) ) {
      return `Esta foto é menor que ${ LOW_RESOLUTION_PX } px e pode ficar pouco nítida na loja. Prefira uma foto maior.`;
    }

    return null;
  };

  const getCardClass = ( image: ProductEditorImageItem ): string => {
    if ( draggingImageId.value === image.id ) {
      return 'opacity-45 border-primary border-dashed ring-2 ring-primary/35 cursor-grabbing';
    }

    if ( image.uploadError ) {
      return 'border-destructive ring-2 ring-destructive/35';
    }

    if ( getImageReadiness( image ) === 'needs-crop' ) {
      return 'border-2 border-dashed border-amber-400';
    }

    return image.id === coverImageId.value ? 'border-primary/70' : 'border-gold-light/40 hover:border-gold-light';
  };

  const triggerFilePicker = () => {
    fileInputRef.value?.click();
  };

  defineExpose( {
    triggerFilePicker
  } );

  const countFreeSlots = (): number => Math.max( 0, props.maxImages - props.images.length );

  const warnAboutGalleryLimit = ( addedCount: number ) => {
    if ( addedCount === 0 ) {
      toast.error( `Limite de ${ props.maxImages } fotos nesta galeria atingido` );
      return;
    }

    toast.warning( `Apenas ${ addedCount } ${ addedCount === 1 ? 'foto foi adicionada' : 'fotos foram adicionadas' }`, {
      description: `O limite desta galeria é de ${ props.maxImages } fotos.`
    } );
  };

  const selectAcceptedFiles = ( fileList: FileList | File[] ): File[] => {
    const selectedFiles = Array.from( fileList );
    const imageFiles = selectedFiles.filter( ( file ) => ACCEPTED_MIME_TYPES.includes( file.type ) );
    const unsupportedCount = selectedFiles.length - imageFiles.length;
    if ( unsupportedCount > 0 ) {
      toast.error( `${ unsupportedCount } ${ unsupportedCount === 1 ? 'arquivo ignorado' : 'arquivos ignorados' }`, {
        description: `Formatos aceitos: ${ ACCEPTED_FORMATS_LABEL }.`
      } );
    }
    if ( imageFiles.length === 0 ) {
      return [];
    }

    const sizedFiles = imageFiles.filter( ( file ) => file.size <= PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES );
    const oversizedCount = imageFiles.length - sizedFiles.length;
    if ( oversizedCount > 0 ) {
      toast.error( `${ oversizedCount } ${ oversizedCount === 1 ? 'arquivo ignorado' : 'arquivos ignorados' }`, {
        description: `Cada foto pode ter no máximo ${ MAX_FILE_SIZE_LABEL }.`
      } );
    }

    const freeSlots = countFreeSlots();
    if ( sizedFiles.length > freeSlots ) {
      warnAboutGalleryLimit( freeSlots );
    }

    return sizedFiles.slice( 0, freeSlots );
  };

  const createRawImageItem = ( { file, size, preview }: ReadPhoto, index: number ): ProductEditorImageItem => ( {
    id: `img-${ Date.now() }-${ index }-${ Math.random().toString( 36 ).slice( 2, 7 ) }`,
    persistedId: null,
    url: URL.createObjectURL( preview ),
    ...buildAutoImageNames( nameSource.value ),
    storagePrefix: null,
    widths: [],
    variantKey: props.targetVariantKey ?? null,
    pendingUpload: markRaw( { processed: null, original: file } ),
    sourceSize: size
  } );

  const processImageBatch = async ( files: File[] ) => {
    if ( isUnmounted ) {
      return;
    }

    const acceptedFiles = selectAcceptedFiles( files );
    if ( acceptedFiles.length === 0 ) {
      return;
    }

    // One at a time: decoding dozens of camera photos at once can exhaust the tab's memory.
    const readPhotos: ReadPhoto[] = [];
    for ( const file of acceptedFiles ) {
      const reading = await readImagePreview( file );
      if ( isUnmounted ) {
        return;
      }
      if ( reading ) {
        readPhotos.push( { file, ...reading } );
      }
    }

    const unreadableCount = acceptedFiles.length - readPhotos.length;
    if ( unreadableCount > 0 ) {
      toast.error( `${ unreadableCount } ${ unreadableCount === 1 ? 'arquivo não pôde ser lido' : 'arquivos não puderam ser lidos' }`, {
        description: `Verifique se são imagens válidas (${ ACCEPTED_FORMATS_LABEL }).`
      } );
    }

    // Counted again because another selection may have filled the gallery while these files were being read.
    const freeSlots = countFreeSlots();
    if ( readPhotos.length > freeSlots ) {
      warnAboutGalleryLimit( freeSlots );
    }

    const createdImages = readPhotos.slice( 0, freeSlots ).map( createRawImageItem );
    if ( createdImages.length === 0 ) {
      return;
    }

    emit( 'update:images', props.prependNewUploads ? [ ...createdImages, ...props.images ] : [ ...props.images, ...createdImages ] );

    const needsCropCount = getImagesNeedingCrop( createdImages ).length;
    if ( needsCropCount > 0 ) {
      toast.warning( `${ needsCropCount } ${ needsCropCount === 1 ? 'foto precisa' : 'fotos precisam' } de recorte`, {
        description: 'Clique nas fotos destacadas em amarelo para ajustá-las antes de salvar.'
      } );
    }
  };

  // Selected photos go straight to the gallery as raw items; each one is adjusted later by clicking it.
  const addImageFiles = async ( fileList: FileList | File[] ) => {
    const files = Array.from( fileList );
    if ( files.length === 0 ) {
      return;
    }

    activeReadBatches.value += 1;
    const run = readBatchQueue.then( () => processImageBatch( files ) );
    readBatchQueue = run.catch( () => undefined );
    try {
      await run;
    } finally {
      activeReadBatches.value = Math.max( 0, activeReadBatches.value - 1 );
    }
  };

  const handleFileInputChange = ( event: Event ) => {
    const input = event.target as HTMLInputElement;
    if ( input.files && input.files.length > 0 ) {
      void addImageFiles( Array.from( input.files ) );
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
      void addImageFiles( Array.from( event.dataTransfer.files ) );
    }
  };

  // Crops always start from the original: the local file when not uploaded yet, otherwise the one stored by the API.
  const resolveCropSource = ( image: ProductEditorImageItem ): Promise<Blob> => {
    if ( image.pendingUpload?.original ) {
      return Promise.resolve( image.pendingUpload.original );
    }

    if ( image.persistedId !== null ) {
      return fetchProductImageOriginalApi( image.persistedId );
    }

    return Promise.reject( new Error( `Image ${ image.id } has no original file` ) );
  };

  const openPhotoEditor = ( image: ProductEditorImageItem ) => {
    if ( editorOpen.value ) {
      return;
    }

    editorTarget.value = {
      imageId: image.id,
      previewUrl: image.url,
      hasAdjustment: getImageReadiness( image ) === 'adjusted',
      loadSource: () => resolveCropSource( image ),
      nameSource: nameSource.value,
      names: {
        fileSlug: image.fileSlug,
        isFileSlugManual: image.isFileSlugManual,
        alt: image.alt,
        isAltManual: image.isAltManual
      }
    };
    editorOpen.value = true;
  };

  // The local original is kept so the photo can be re-cropped again before the product is saved.
  const applyAdjustment = ( image: ProductEditorImageItem, adjustment: PhotoEditorResult[ 'adjustment' ] ): ProductEditorImageItem => {
    if ( !adjustment ) {
      return image;
    }

    return {
      ...image,
      url: adjustment.previewUrl,
      pendingUpload: markRaw( { processed: adjustment.processed, original: image.pendingUpload?.original ?? null } ),
      sourceSize: null,
      uploadError: undefined
    };
  };

  const handleEditorComplete = ( { imageId, names, adjustment }: PhotoEditorResult ) => {
    const target = props.images.find( ( img ) => img.id === imageId );
    if ( !target ) {
      if ( adjustment ) {
        URL.revokeObjectURL( adjustment.previewUrl );
      }
      return;
    }

    const updatedImage = applyAdjustment( { ...target, ...names }, adjustment );
    emit( 'update:images', props.images.map( ( img ) => ( img.id === target.id ? updatedImage : img ) ) );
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
