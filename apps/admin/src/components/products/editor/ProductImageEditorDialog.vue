<template>
  <Dialog :open="open" @update:open="handleOpenChange">
    <DialogContent class="[--crop-size:clamp(300px,calc(100vh-26rem),520px)] sm:max-w-3xl md:max-w-[calc(var(--crop-size)+30rem)] p-0 gap-0 overflow-hidden bg-card text-foreground">
      <DialogHeader class="border-b border-gold-light/25 bg-surface/45 px-6 py-4 pr-12 text-left">
        <DialogTitle class="font-serif text-xl font-semibold tracking-tight text-foreground">
          Editar foto
        </DialogTitle>

        <DialogDescription class="text-xs text-muted-foreground">
          Ajuste o recorte quadrado e revise o nome do arquivo e o texto alternativo.
        </DialogDescription>
      </DialogHeader>

      <div class="grid gap-6 px-6 py-5 max-h-[calc(100vh-14rem)] overflow-y-auto md:grid-cols-[var(--crop-size)_minmax(0,1fr)]" v-if="target">
        <!-- Photo Column -->
        <div class="mx-auto w-full max-w-[300px] space-y-3 md:max-w-none">
          <template v-if="isFraming">
            <!-- Interactive Square Viewport -->
            <div tabindex="0" role="group" aria-label="Área de recorte. Arraste ou use as setas do teclado para posicionar a foto, Shift com setas para passos maiores e Home para centralizar." class="relative w-full aspect-square rounded-2xl border-2 overflow-hidden select-none touch-none shadow-warm-md cursor-grab active:cursor-grabbing transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" :class="zoom < 1 ? 'border-primary bg-white' : 'border-gold-light/55 bg-surface/60'" @pointerdown="handlePointerDown" @pointermove="handlePointerMove" @pointerup="handlePointerUp" @pointercancel="handlePointerUp" @keydown="handleViewportKeydown">
              <img alt="Prévia para recorte quadrado" class="absolute max-w-none pointer-events-none select-none" draggable="false" v-if="imageMetrics.loaded && sourceUrl" :src="sourceUrl" :style="previewImageStyle" />

              <div class="absolute inset-0 flex items-center justify-center gap-2 text-xs text-muted-foreground" v-else>
                <Loader2 class="size-4 animate-spin" aria-hidden="true" />
                <span>Carregando foto original...</span>
              </div>

              <!-- Rule of Thirds Grid -->
              <div class="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-35" aria-hidden="true">
                <span class="border-r border-b border-white/60 shadow-[inset_0_0_0_1px_rgba(62,50,29,0.12)]" />
                <span class="border-r border-b border-white/60 shadow-[inset_0_0_0_1px_rgba(62,50,29,0.12)]" />
                <span class="border-b border-white/60 shadow-[inset_0_0_0_1px_rgba(62,50,29,0.12)]" />
                <span class="border-r border-b border-white/60 shadow-[inset_0_0_0_1px_rgba(62,50,29,0.12)]" />
                <span class="border-r border-b border-white/60 shadow-[inset_0_0_0_1px_rgba(62,50,29,0.12)]" />
                <span class="border-b border-white/60 shadow-[inset_0_0_0_1px_rgba(62,50,29,0.12)]" />
                <span class="border-r border-white/60 shadow-[inset_0_0_0_1px_rgba(62,50,29,0.12)]" />
                <span class="border-r border-white/60 shadow-[inset_0_0_0_1px_rgba(62,50,29,0.12)]" />
                <span class="shadow-[inset_0_0_0_1px_rgba(62,50,29,0.12)]" />
              </div>
            </div>

            <!-- Zoom Controls -->
            <div class="space-y-2">
              <p class="text-[11px] leading-snug text-muted-foreground">
                Arraste ou use as setas do teclado para reposicionar.
              </p>

              <div class="flex items-center gap-2.5">
                <Button type="button" variant="outline" size="icon-sm" aria-label="Diminuir zoom" class="size-8 rounded-lg border-gold-light/50 bg-background text-foreground hover:bg-surface cursor-pointer shrink-0" :disabled="zoom <= effectiveMinZoom" @click="adjustZoom( -0.1 )">
                  <ZoomOut class="size-3.5" aria-hidden="true" />
                </Button>

                <input type="range" step="0.01" aria-label="Zoom do recorte" class="w-full accent-[hsl(var(--primary))] cursor-pointer" :min="effectiveMinZoom" :max="MAX_ZOOM" :value="zoom" @input="handleZoomSlider" />

                <Button type="button" variant="outline" size="icon-sm" aria-label="Aumentar zoom" class="size-8 rounded-lg border-gold-light/50 bg-background text-foreground hover:bg-surface cursor-pointer shrink-0" :disabled="zoom >= MAX_ZOOM" @click="adjustZoom( 0.1 )">
                  <ZoomIn class="size-3.5" aria-hidden="true" />
                </Button>
              </div>

              <div class="flex items-center justify-between gap-2 text-[11px]">
                <span class="whitespace-nowrap font-medium text-muted-foreground tabular-nums">
                  Zoom: {{ Math.round( zoom * 100 ) }}%
                </span>

                <div class="flex items-center gap-1.5">
                  <Button type="button" variant="outline" size="xs" title="Encaixar imagem inteira com margem branca" class="h-6 rounded-md border-gold-light/50 bg-background px-2 text-[11px] font-medium text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" v-if="fitZoom < 1" @click="fitEntireImage">
                    <Scan class="size-3 text-gold-dark" aria-hidden="true" />
                    <span>Encaixar inteira</span>
                  </Button>

                  <Button type="button" variant="ghost" size="xs" title="Restaurar enquadramento padrão (100%)" class="h-6 rounded-md px-2 text-[11px] font-medium text-muted-foreground hover:text-gold-dark hover:bg-surface cursor-pointer" @click="resetTransform">
                    <RotateCcw class="size-3" aria-hidden="true" />
                    <span>100%</span>
                  </Button>
                </div>
              </div>

              <dl class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-gold-light/25 pt-2 text-[11px] text-muted-foreground tabular-nums" v-if="imageMetrics.loaded">
                <div class="flex gap-1 whitespace-nowrap">
                  <dt>Original:</dt>
                  <dd>{{ imageMetrics.naturalWidth }} × {{ imageMetrics.naturalHeight }} px</dd>
                </div>

                <div class="flex gap-1 whitespace-nowrap">
                  <dt>Final:</dt>
                  <dd class="font-semibold text-foreground">{{ outputPx }} × {{ outputPx }} px</dd>
                </div>
              </dl>

              <div class="flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug" v-if="resolutionNotice" :class="resolutionNotice.isBlocking ? 'border-destructive/40 bg-destructive/10 text-destructive' : 'border-amber-500/40 bg-amber-50 text-amber-900'" :role="resolutionNotice.isBlocking ? 'alert' : 'status'">
                <AlertCircle class="size-3.5 mt-px shrink-0" aria-hidden="true" />
                <span>{{ resolutionNotice.message }}</span>
              </div>
            </div>
          </template>

          <template v-else>
            <!-- Current Adjusted Photo -->
            <div class="relative w-full aspect-square rounded-2xl border-2 border-gold-light/55 bg-white overflow-hidden shadow-warm-md">
              <img class="size-full object-cover select-none" draggable="false" :src="target.previewUrl" :alt="names.alt || target.nameSource" />
            </div>

            <div class="space-y-1.5">
              <Button type="button" variant="outline" class="w-full rounded-xl border-gold-light/50 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="startFraming">
                <Crop class="size-4 text-gold-dark" aria-hidden="true" />
                <span>Refazer recorte</span>
              </Button>

              <p class="text-center text-[11px] leading-snug text-muted-foreground">
                O novo recorte parte da foto original enviada.
              </p>
            </div>
          </template>
        </div>

        <!-- Details Column -->
        <div class="space-y-4 min-w-0">
          <!-- File Name & Alt Text -->
          <div class="rounded-xl border border-gold-light/40 bg-surface/45 p-4">
            <ProductImageNameFields id-prefix="photo-names" :name-source="target.nameSource" v-model="names" />
          </div>
        </div>
      </div>

      <DialogFooter class="border-t border-gold-light/25 bg-surface/40 px-6 py-4 flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
        <Button type="button" variant="outline" class="rounded-xl border-gold-light/50 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="handleOpenChange( false )">
          Cancelar
        </Button>

        <Button type="button" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm cursor-pointer" :disabled="isProcessing || !canConfirm" @click="confirmChanges">
          <Loader2 class="size-4 animate-spin" aria-hidden="true" v-if="isProcessing" />
          <span>Salvar ajuste</span>
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
  import { computed, onBeforeUnmount, ref, watch } from 'vue';
  import { AlertCircle, Crop, Loader2, RotateCcw, Scan, ZoomIn, ZoomOut } from '@lucide/vue';
  import { toast } from 'vue-sonner';
  import { PRODUCT_IMAGE_MIN_SOURCE_PX } from '@sagrada-familia/contracts';
  import { Button } from '@sagrada-familia/ui/button';
  import ProductImageNameFields from '@/components/products/editor/ProductImageNameFields.vue';
  import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
  import type { ProductImageNames } from '@/lib/product-editor';
  import { computeOutputPx, CROP_VIEWPORT_PX, loadImageElement, LOW_RESOLUTION_PX, renderSquareCrop } from '@/lib/square-crop';

  export interface PhotoEditorTarget {
    imageId: string;
    previewUrl: string;
    // Adjusted photos open on their current result; raw photos open straight in the cropper.
    hasAdjustment: boolean;
    loadSource: () => Promise<Blob>;
    nameSource: string;
    names: ProductImageNames;
  }

  export interface PhotoAdjustment {
    processed: Blob;
    previewUrl: string;
  }

  export interface PhotoEditorResult {
    imageId: string;
    names: ProductImageNames;
    adjustment: PhotoAdjustment | null;
  }

  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 3;
  const KEYBOARD_PAN_STEP_PX = 8;
  const KEYBOARD_PAN_FAST_STEP_PX = 24;
  const UNLOADED_METRICS = { loaded: false, naturalWidth: 800, naturalHeight: 800 };

  const props = defineProps<{
    open: boolean;
    target: PhotoEditorTarget | null;
  }>();

  const emit = defineEmits<{
    'update:open': [ value: boolean ];
    complete: [ result: PhotoEditorResult ];
  }>();

  const zoom = ref<number>( 1 );
  const offsetX = ref<number>( 0 );
  const offsetY = ref<number>( 0 );
  const isProcessing = ref<boolean>( false );
  const isFraming = ref<boolean>( false );
  const sourceUrl = ref<string | null>( null );
  const names = ref<ProductImageNames>( { fileSlug: '', isFileSlugManual: false, alt: '', isAltManual: false } );
  const imageMetrics = ref<{ loaded: boolean; naturalWidth: number; naturalHeight: number }>( UNLOADED_METRICS );

  // Bumped whenever the dialog closes or switches photo, so a late original from a previous photo is dropped.
  let sessionId = 0;

  const dragState = ref<{ active: boolean; pointerId: number | null; startX: number; startY: number; initialOffsetX: number; initialOffsetY: number; cropPxPerScreenPx: number }>( {
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    initialOffsetX: 0,
    initialOffsetY: 0,
    cropPxPerScreenPx: 1
  } );

  const clamp = ( value: number, min: number, max: number ): number => {
    return Math.min( max, Math.max( min, value ) );
  };

  const baseScale = computed<number>( () => {
    const { naturalWidth, naturalHeight } = imageMetrics.value;
    if ( naturalWidth <= 0 || naturalHeight <= 0 ) {
      return 1;
    }

    return Math.max( CROP_VIEWPORT_PX / naturalWidth, CROP_VIEWPORT_PX / naturalHeight );
  } );

  const drawDimensions = computed<{ width: number; height: number }>( () => {
    const scale = baseScale.value * zoom.value;
    return {
      width: imageMetrics.value.naturalWidth * scale,
      height: imageMetrics.value.naturalHeight * scale
    };
  } );

  const fitZoom = computed<number>( () => {
    const { naturalWidth, naturalHeight } = imageMetrics.value;
    if ( naturalWidth <= 0 || naturalHeight <= 0 ) {
      return 1;
    }

    const coverScale = Math.max( CROP_VIEWPORT_PX / naturalWidth, CROP_VIEWPORT_PX / naturalHeight );
    const containScale = Math.min( CROP_VIEWPORT_PX / naturalWidth, CROP_VIEWPORT_PX / naturalHeight );
    return clamp( Number( ( containScale / coverScale ).toFixed( 2 ) ), 0.25, 1 );
  } );

  const effectiveMinZoom = computed<number>( () => {
    return Math.min( MIN_ZOOM, fitZoom.value );
  } );

  const outputPx = computed<number>( () => {
    const { naturalWidth, naturalHeight } = imageMetrics.value;
    return computeOutputPx( naturalWidth, naturalHeight, zoom.value );
  } );

  const isBelowMinimumResolution = computed<boolean>( () => imageMetrics.value.loaded && outputPx.value < PRODUCT_IMAGE_MIN_SOURCE_PX );

  const resolutionNotice = computed<{ isBlocking: boolean; message: string } | null>( () => {
    if ( !imageMetrics.value.loaded ) {
      return null;
    }

    if ( isBelowMinimumResolution.value ) {
      return { isBlocking: true, message: `A foto final ficaria com ${ outputPx.value }px, abaixo do mínimo de ${ PRODUCT_IMAGE_MIN_SOURCE_PX }px. Reduza o zoom para completar com margem branca ou use uma foto maior.` };
    }

    if ( outputPx.value < LOW_RESOLUTION_PX ) {
      return { isBlocking: false, message: `A foto final ficará com ${ outputPx.value }px (o ideal é ${ LOW_RESOLUTION_PX }px ou mais). Ela pode ficar pouco nítida na loja.` };
    }

    return null;
  } );

  const canConfirm = computed<boolean>( () => {
    if ( names.value.fileSlug.trim().length === 0 ) {
      return false;
    }

    if ( !isFraming.value ) {
      return true;
    }

    return imageMetrics.value.loaded && !isBelowMinimumResolution.value;
  } );

  const maxOffsets = computed<{ x: number; y: number }>( () => {
    return {
      x: Math.abs( drawDimensions.value.width - CROP_VIEWPORT_PX ) / 2,
      y: Math.abs( drawDimensions.value.height - CROP_VIEWPORT_PX ) / 2
    };
  } );

  const clampCurrentOffsets = () => {
    offsetX.value = clamp( offsetX.value, -maxOffsets.value.x, maxOffsets.value.x ) || 0;
    offsetY.value = clamp( offsetY.value, -maxOffsets.value.y, maxOffsets.value.y ) || 0;
  };

  // Framing is computed on a CROP_VIEWPORT_PX square and drawn as percentages of the frame, whatever its CSS size.
  const toFramePercent = ( cropPx: number ): string => `${ ( cropPx / CROP_VIEWPORT_PX ) * 100 }%`;

  const previewImageStyle = computed( () => {
    const { width, height } = drawDimensions.value;

    return {
      width: toFramePercent( width ),
      height: toFramePercent( height ),
      left: toFramePercent( ( CROP_VIEWPORT_PX - width ) / 2 + offsetX.value ),
      top: toFramePercent( ( CROP_VIEWPORT_PX - height ) / 2 + offsetY.value )
    };
  } );

  const resetTransform = () => {
    zoom.value = 1;
    offsetX.value = 0;
    offsetY.value = 0;
  };

  const fitEntireImage = () => {
    zoom.value = fitZoom.value;
    offsetX.value = 0;
    offsetY.value = 0;
  };

  const loadSourceMetrics = async () => {
    const measuredUrl = sourceUrl.value;
    if ( !measuredUrl ) {
      return;
    }

    const img = await loadImageElement( measuredUrl );
    if ( sourceUrl.value !== measuredUrl ) {
      return;
    }

    if ( !img || !img.naturalWidth || !img.naturalHeight ) {
      toast.error( 'Não foi possível carregar esta imagem', { description: 'Verifique se o arquivo é uma imagem válida.' } );
      imageMetrics.value = UNLOADED_METRICS;
      return;
    }

    imageMetrics.value = { loaded: true, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight };
    clampCurrentOffsets();
  };

  // Keeps what is on screen, so the closing animation never shows an emptied dialog.
  const discardPendingLoad = () => {
    sessionId += 1;
  };

  const releaseSourceUrl = () => {
    if ( sourceUrl.value ) {
      URL.revokeObjectURL( sourceUrl.value );
      sourceUrl.value = null;
    }
  };

  onBeforeUnmount( () => {
    discardPendingLoad();
    releaseSourceUrl();
  } );

  const closeDialog = () => {
    discardPendingLoad();
    emit( 'update:open', false );
  };

  // Crops always start from the original upload, never from the already cropped result.
  const startFraming = async () => {
    const target = props.target;
    if ( !target ) {
      return;
    }

    const requestSessionId = sessionId;
    isFraming.value = true;
    let source: Blob;
    try {
      source = await target.loadSource();
    } catch {
      if ( requestSessionId === sessionId ) {
        toast.error( 'Não foi possível carregar a foto original', { description: 'Verifique sua conexão e tente novamente.' } );
        if ( target.hasAdjustment ) {
          isFraming.value = false;
        } else {
          closeDialog();
        }
      }
      return;
    }

    if ( requestSessionId !== sessionId ) {
      return;
    }

    sourceUrl.value = URL.createObjectURL( source );
    await loadSourceMetrics();
  };

  const loadTarget = () => {
    const target = props.target;
    if ( !target ) {
      return;
    }

    discardPendingLoad();
    releaseSourceUrl();
    imageMetrics.value = UNLOADED_METRICS;
    resetTransform();
    names.value = { ...target.names };
    isFraming.value = false;

    if ( !target.hasAdjustment ) {
      void startFraming();
    }
  };

  watch( [ () => props.open, () => props.target ], ( [ isOpen ] ) => {
    if ( isOpen ) {
      loadTarget();
    }
  }, { immediate: true } );

  const adjustZoom = ( delta: number ) => {
    zoom.value = clamp( Number( ( zoom.value + delta ).toFixed( 2 ) ), effectiveMinZoom.value, MAX_ZOOM );
    clampCurrentOffsets();
  };

  const handleZoomSlider = ( event: Event ) => {
    const target = event.target as HTMLInputElement;
    zoom.value = clamp( Number( target.value ), effectiveMinZoom.value, MAX_ZOOM );
    clampCurrentOffsets();
  };

  const handlePointerDown = ( event: PointerEvent ) => {
    const element = event.currentTarget as HTMLElement;
    element.setPointerCapture( event.pointerId );

    dragState.value = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      initialOffsetX: offsetX.value,
      initialOffsetY: offsetY.value,
      cropPxPerScreenPx: CROP_VIEWPORT_PX / element.clientWidth
    };
  };

  const handlePointerMove = ( event: PointerEvent ) => {
    if ( !dragState.value.active ) {
      return;
    }

    const deltaX = ( event.clientX - dragState.value.startX ) * dragState.value.cropPxPerScreenPx;
    const deltaY = ( event.clientY - dragState.value.startY ) * dragState.value.cropPxPerScreenPx;
    offsetX.value = clamp( dragState.value.initialOffsetX + deltaX, -maxOffsets.value.x, maxOffsets.value.x );
    offsetY.value = clamp( dragState.value.initialOffsetY + deltaY, -maxOffsets.value.y, maxOffsets.value.y );
  };

  const handlePointerUp = ( event: PointerEvent ) => {
    if ( !dragState.value.active ) {
      return;
    }

    const element = event.currentTarget as HTMLElement | null;
    if ( element && element.hasPointerCapture( event.pointerId ) ) {
      element.releasePointerCapture( event.pointerId );
    }

    dragState.value.active = false;
    dragState.value.pointerId = null;
  };

  const handleViewportKeydown = ( event: KeyboardEvent ) => {
    if ( !imageMetrics.value.loaded || dragState.value.active ) {
      return;
    }

    const step = event.shiftKey ? KEYBOARD_PAN_FAST_STEP_PX : KEYBOARD_PAN_STEP_PX;

    switch ( event.key ) {
      case 'ArrowLeft':
        offsetX.value -= step;
        break;
      case 'ArrowRight':
        offsetX.value += step;
        break;
      case 'ArrowUp':
        offsetY.value -= step;
        break;
      case 'ArrowDown':
        offsetY.value += step;
        break;
      case 'Home':
        offsetX.value = 0;
        offsetY.value = 0;
        break;
      default:
        return;
    }

    event.preventDefault();
    clampCurrentOffsets();
  };

  const confirmChanges = async () => {
    const target = props.target;
    if ( !target || isProcessing.value || !canConfirm.value ) {
      return;
    }

    if ( !isFraming.value ) {
      emit( 'complete', { imageId: target.imageId, names: { ...names.value }, adjustment: null } );
      closeDialog();
      return;
    }

    const croppedSourceUrl = sourceUrl.value;
    if ( !croppedSourceUrl ) {
      return;
    }

    isProcessing.value = true;
    try {
      const { blob, sizePx } = await renderSquareCrop( croppedSourceUrl, zoom.value, offsetX.value, offsetY.value );
      if ( sizePx < PRODUCT_IMAGE_MIN_SOURCE_PX ) {
        toast.error( `A foto precisa ter ao menos ${ PRODUCT_IMAGE_MIN_SOURCE_PX }px de resolução efetiva` );
        return;
      }

      emit( 'complete', {
        imageId: target.imageId,
        names: { ...names.value },
        adjustment: { processed: blob, previewUrl: URL.createObjectURL( blob ) }
      } );
      closeDialog();
    } catch {
      toast.error( 'Não foi possível processar esta imagem', { description: 'Tente novamente ou escolha outro arquivo.' } );
    } finally {
      isProcessing.value = false;
    }
  };

  const handleOpenChange = ( nextOpen: boolean ) => {
    if ( isProcessing.value ) {
      return;
    }

    if ( nextOpen ) {
      emit( 'update:open', true );
      return;
    }

    closeDialog();
  };
</script>
