<template>
  <Dialog :open="open" @update:open="handleOpenChange">
    <DialogContent class="sm:max-w-xl p-0 gap-0 overflow-hidden bg-card text-foreground">
      <DialogHeader class="border-b border-gold-light/25 bg-surface/45 px-6 py-4 pr-12 text-left">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-dark">
            Enquadramento &amp; Estúdio
          </span>

          <Badge variant="outline" class="rounded-full border-gold-light bg-card px-2.5 py-0 text-[11px] font-semibold text-gold-dark tabular-nums" v-if="items.length > 1">
            Foto {{ currentIndex + 1 }} de {{ items.length }}
          </Badge>
        </div>

        <DialogTitle class="font-serif text-xl font-semibold tracking-tight text-foreground">
          Recorte quadrado (1:1) da imagem
        </DialogTitle>

        <DialogDescription class="text-xs text-muted-foreground">
          Arraste para posicionar e ajuste o zoom para padronizar a foto na vitrine da loja.
        </DialogDescription>
      </DialogHeader>

      <div class="px-6 py-5 space-y-5" v-if="currentItem">
        <!-- Multi-photo queue progress strip -->
        <div class="grid gap-1.5" v-if="items.length > 1" :style="{ gridTemplateColumns: `repeat(${ items.length }, minmax(0, 1fr))` }">
          <span class="h-1 rounded-full transition-colors" v-for="( item, idx ) in items" :key="item.id" :class="idx < currentIndex ? 'bg-emerald-600' : idx === currentIndex ? 'bg-primary' : 'bg-gold-light/30'" />
        </div>

        <!-- Interactive Square Viewport -->
        <div class="space-y-3">
          <div class="relative mx-auto w-[300px] h-[300px] rounded-2xl border-2 overflow-hidden select-none touch-none shadow-warm-md cursor-grab active:cursor-grabbing transition-colors" :class="removeBackground || zoom < 1 ? 'border-primary bg-white' : 'border-gold-light/55 bg-surface/60'" @pointerdown="handlePointerDown" @pointermove="handlePointerMove" @pointerup="handlePointerUp" @pointercancel="handlePointerUp">
            <img alt="Prévia para recorte quadrado" class="absolute max-w-none pointer-events-none select-none" draggable="false" v-if="imageMetrics.loaded" :src="currentItem.sourceUrl" :style="previewImageStyle" />

            <div class="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground" v-else>
              Carregando imagem...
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

            <!-- Studio White-Background Indicator Pill -->
            <Badge variant="outline" class="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full border-gold-light/70 bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold text-gold-dark shadow-warm-sm" v-if="removeBackground">
              <Wand2 class="size-3" aria-hidden="true" />
              Fundo branco marcado
            </Badge>
          </div>

          <!-- Zoom Controls -->
          <div class="mx-auto max-w-[300px] space-y-2">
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
              <span class="font-medium text-muted-foreground tabular-nums">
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
          </div>
        </div>

        <!-- Background Removal Prompt -->
        <div class="rounded-xl border border-gold-light/40 bg-surface/45 p-4 space-y-3">
          <div class="flex items-start gap-2.5">
            <span class="size-8 rounded-xl bg-primary/10 border border-gold-light/45 text-gold-dark flex items-center justify-center shrink-0" aria-hidden="true">
              <Wand2 class="size-4" />
            </span>

            <div class="space-y-0.5 min-w-0">
              <p class="text-sm font-semibold text-foreground">
                Remover fundo e aplicar fundo branco?
              </p>

              <p class="text-xs text-muted-foreground leading-relaxed">
                O recorte 1:1 é aplicado agora. Se você ativar a remoção de fundo, a imagem será marcada para receber fundo branco limpo automaticamente.
              </p>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <TooltipProvider :delay-duration="200">
              <Tooltip>
                <TooltipTrigger :as-child="true">
                  <span tabindex="0" class="inline-flex w-full rounded-xl cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <button type="button" disabled aria-label="Sim, fundo branco (em breve)" class="pointer-events-none w-full inline-flex items-center justify-center gap-2 rounded-xl border border-gold-light/40 bg-background/60 px-3 py-2 text-xs font-semibold text-muted-foreground opacity-55">
                      <Wand2 class="size-3.5" aria-hidden="true" />
                      <span>Sim, fundo branco</span>
                    </button>
                  </span>
                </TooltipTrigger>

                <TooltipContent side="top">
                  Remoção automática de fundo branco disponível em breve
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <button type="button" class="inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" :aria-pressed="!removeBackground" :class="!removeBackground ? 'border-primary bg-surface text-gold-dark shadow-warm-sm' : 'border-gold-light/50 bg-background text-muted-foreground hover:bg-surface hover:text-foreground'" @click="removeBackground = false">
              <ImageIcon class="size-3.5" aria-hidden="true" />
              <span>Manter original</span>
            </button>
          </div>
        </div>
      </div>

      <DialogFooter class="border-t border-gold-light/25 bg-surface/40 px-6 py-4 flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
        <Button type="button" variant="outline" class="rounded-xl border-gold-light/50 bg-background text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="handleOpenChange( false )">
          Cancelar
        </Button>

        <div class="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="outline" class="rounded-xl border-gold-light/55 bg-background text-gold-dark hover:bg-surface text-xs font-semibold cursor-pointer" v-if="remainingAfterCurrent > 0" :disabled="isProcessing" @click="applyToRemainingAndFinish">
            Aplicar 1:1 automático nas restantes ({{ remainingAfterCurrent }})
          </Button>

          <Button type="button" class="rounded-xl bg-primary text-primary-foreground hover:bg-gold-dark font-semibold shadow-warm-sm cursor-pointer" :disabled="isProcessing || !currentItem" @click="confirmCurrentStep">
            <span>{{ remainingAfterCurrent > 0 ? 'Próxima foto' : ( currentItem?.existingImageId ? 'Salvar recorte' : 'Confirmar e adicionar' ) }}</span>
          </Button>
        </div>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { Image as ImageIcon, RotateCcw, Scan, Wand2, ZoomIn, ZoomOut } from '@lucide/vue';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

  export interface CropQueueItem {
    id: string;
    sourceUrl: string;
    fileName: string;
    backgroundRemoved?: boolean;
    existingImageId?: string;
    targetVariantId?: string | null;
  }

  export interface CroppedImageResult {
    url: string;
    alt: string;
    backgroundRemoved: boolean;
    existingImageId?: string;
    targetVariantId?: string | null;
  }

  const VIEWPORT_PX = 300;
  const OUTPUT_PX = 800;
  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 3;

  const props = defineProps<{
    open: boolean;
    items: CropQueueItem[];
  }>();

  const emit = defineEmits<{
    'update:open': [ value: boolean ];
    complete: [ results: CroppedImageResult[] ];
  }>();

  const currentIndex = ref<number>( 0 );
  const collectedResults = ref<CroppedImageResult[]>( [] );
  const zoom = ref<number>( 1 );
  const offsetX = ref<number>( 0 );
  const offsetY = ref<number>( 0 );
  const removeBackground = ref<boolean>( false );
  const isProcessing = ref<boolean>( false );

  const imageMetrics = ref<{ loaded: boolean; naturalWidth: number; naturalHeight: number }>( {
    loaded: false,
    naturalWidth: 800,
    naturalHeight: 800
  } );

  const dragState = ref<{ active: boolean; pointerId: number | null; startX: number; startY: number; initialOffsetX: number; initialOffsetY: number }>( {
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    initialOffsetX: 0,
    initialOffsetY: 0
  } );

  const currentItem = computed<CropQueueItem | undefined>( () => {
    return props.items[ currentIndex.value ];
  } );

  const remainingAfterCurrent = computed<number>( () => {
    return Math.max( 0, props.items.length - currentIndex.value - 1 );
  } );

  const clamp = ( value: number, min: number, max: number ): number => {
    return Math.min( max, Math.max( min, value ) );
  };

  const baseScale = computed<number>( () => {
    const { naturalWidth, naturalHeight } = imageMetrics.value;
    if ( naturalWidth <= 0 || naturalHeight <= 0 ) {
      return 1;
    }

    return Math.max( VIEWPORT_PX / naturalWidth, VIEWPORT_PX / naturalHeight );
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

    const coverScale = Math.max( VIEWPORT_PX / naturalWidth, VIEWPORT_PX / naturalHeight );
    const containScale = Math.min( VIEWPORT_PX / naturalWidth, VIEWPORT_PX / naturalHeight );
    return clamp( Number( ( containScale / coverScale ).toFixed( 2 ) ), 0.25, 1 );
  } );

  const effectiveMinZoom = computed<number>( () => {
    return Math.min( MIN_ZOOM, fitZoom.value );
  } );

  const maxOffsets = computed<{ x: number; y: number }>( () => {
    return {
      x: Math.abs( drawDimensions.value.width - VIEWPORT_PX ) / 2,
      y: Math.abs( drawDimensions.value.height - VIEWPORT_PX ) / 2
    };
  } );

  const clampCurrentOffsets = () => {
    offsetX.value = clamp( offsetX.value, -maxOffsets.value.x, maxOffsets.value.x );
    offsetY.value = clamp( offsetY.value, -maxOffsets.value.y, maxOffsets.value.y );
  };

  const previewImageStyle = computed( () => {
    const { width, height } = drawDimensions.value;
    const left = ( VIEWPORT_PX - width ) / 2 + offsetX.value;
    const top = ( VIEWPORT_PX - height ) / 2 + offsetY.value;

    return {
      width: `${ width }px`,
      height: `${ height }px`,
      left: `${ left }px`,
      top: `${ top }px`
    };
  } );

  const loadImageElement = ( sourceUrl: string, withCors: boolean ): Promise<HTMLImageElement> => {
    return new Promise( ( resolve, reject ) => {
      const img = new Image();
      if ( withCors && !sourceUrl.startsWith( 'blob:' ) && !sourceUrl.startsWith( 'data:' ) ) {
        img.crossOrigin = 'anonymous';
      }

      img.onload = () => resolve( img );
      img.onerror = ( err ) => reject( err );
      img.src = sourceUrl;
    } );
  };

  const loadImageSafely = async ( sourceUrl: string ): Promise<HTMLImageElement | null> => {
    try {
      return await loadImageElement( sourceUrl, true );
    } catch {
      try {
        return await loadImageElement( sourceUrl, false );
      } catch {
        return null;
      }
    }
  };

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

  const loadCurrentItem = async () => {
    const item = currentItem.value;
    if ( !item ) {
      return;
    }

    resetTransform();
    removeBackground.value = item.backgroundRemoved ?? false;
    imageMetrics.value = { loaded: false, naturalWidth: 800, naturalHeight: 800 };

    const img = await loadImageSafely( item.sourceUrl );
    if ( currentItem.value?.id !== item.id ) {
      return;
    }

    if ( img ) {
      imageMetrics.value = {
        loaded: true,
        naturalWidth: img.naturalWidth || 800,
        naturalHeight: img.naturalHeight || 800
      };
    } else {
      imageMetrics.value = { loaded: true, naturalWidth: 800, naturalHeight: 800 };
    }
  };

  watch( [ () => props.open, () => props.items ], ( [ isOpen ] ) => {
    if ( isOpen ) {
      currentIndex.value = 0;
      collectedResults.value = [];
      void loadCurrentItem();
    }
  }, { immediate: true } );

  watch( currentIndex, () => {
    if ( props.open ) {
      void loadCurrentItem();
    }
  } );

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
    const target = event.currentTarget as HTMLElement | null;
    if ( target ) {
      target.setPointerCapture( event.pointerId );
    }

    dragState.value = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      initialOffsetX: offsetX.value,
      initialOffsetY: offsetY.value
    };
  };

  const handlePointerMove = ( event: PointerEvent ) => {
    if ( !dragState.value.active ) {
      return;
    }

    const deltaX = event.clientX - dragState.value.startX;
    const deltaY = event.clientY - dragState.value.startY;
    offsetX.value = clamp( dragState.value.initialOffsetX + deltaX, -maxOffsets.value.x, maxOffsets.value.x );
    offsetY.value = clamp( dragState.value.initialOffsetY + deltaY, -maxOffsets.value.y, maxOffsets.value.y );
  };

  const handlePointerUp = ( event: PointerEvent ) => {
    if ( !dragState.value.active ) {
      return;
    }

    const target = event.currentTarget as HTMLElement | null;
    if ( target && target.hasPointerCapture( event.pointerId ) ) {
      target.releasePointerCapture( event.pointerId );
    }

    dragState.value.active = false;
    dragState.value.pointerId = null;
  };

  const renderSquareCropDataUrl = async (
    item: CropQueueItem,
    cropZoom: number,
    cropOffsetX: number,
    cropOffsetY: number
  ): Promise<string> => {
    const img = await loadImageSafely( item.sourceUrl );
    if ( !img || !img.naturalWidth || !img.naturalHeight ) {
      return item.sourceUrl;
    }

    const canvas = document.createElement( 'canvas' );
    canvas.width = OUTPUT_PX;
    canvas.height = OUTPUT_PX;
    const ctx = canvas.getContext( '2d' );
    if ( !ctx ) {
      return item.sourceUrl;
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect( 0, 0, OUTPUT_PX, OUTPUT_PX );

    const itemBaseScale = Math.max( VIEWPORT_PX / img.naturalWidth, VIEWPORT_PX / img.naturalHeight );
    const scale = itemBaseScale * cropZoom;
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const ratio = OUTPUT_PX / VIEWPORT_PX;

    const canvasDrawW = drawW * ratio;
    const canvasDrawH = drawH * ratio;
    const canvasX = ( OUTPUT_PX - canvasDrawW ) / 2 + cropOffsetX * ratio;
    const canvasY = ( OUTPUT_PX - canvasDrawH ) / 2 + cropOffsetY * ratio;

    ctx.drawImage( img, canvasX, canvasY, canvasDrawW, canvasDrawH );

    try {
      return canvas.toDataURL( 'image/jpeg', 0.9 );
    } catch {
      return item.sourceUrl;
    }
  };

  const buildResultForItem = async (
    item: CropQueueItem,
    cropZoom: number,
    cropOffsetX: number,
    cropOffsetY: number,
    applyBgRemoval: boolean
  ): Promise<CroppedImageResult> => {
    const url = await renderSquareCropDataUrl( item, cropZoom, cropOffsetX, cropOffsetY );
    const cleanAlt = item.fileName.replace( /\.[^/.]+$/, '' ).replace( /[-_]+/g, ' ' ).trim();

    return {
      url,
      alt: cleanAlt || 'Imagem do produto',
      backgroundRemoved: applyBgRemoval,
      existingImageId: item.existingImageId,
      targetVariantId: item.targetVariantId ?? null
    };
  };

  const confirmCurrentStep = async () => {
    const item = currentItem.value;
    if ( !item || isProcessing.value ) {
      return;
    }

    isProcessing.value = true;
    try {
      const result = await buildResultForItem( item, zoom.value, offsetX.value, offsetY.value, removeBackground.value );
      const nextCollected = [ ...collectedResults.value, result ];

      if ( currentIndex.value < props.items.length - 1 ) {
        collectedResults.value = nextCollected;
        currentIndex.value += 1;
      } else {
        emit( 'complete', nextCollected );
        emit( 'update:open', false );
      }
    } finally {
      isProcessing.value = false;
    }
  };

  const applyToRemainingAndFinish = async () => {
    const item = currentItem.value;
    if ( !item || isProcessing.value ) {
      return;
    }

    isProcessing.value = true;
    try {
      const currentResult = await buildResultForItem( item, zoom.value, offsetX.value, offsetY.value, removeBackground.value );
      const remainingItems = props.items.slice( currentIndex.value + 1 );
      const remainingResults = await Promise.all(
        remainingItems.map( ( nextItem ) => (
          buildResultForItem( nextItem, 1, 0, 0, nextItem.backgroundRemoved ?? removeBackground.value )
        ) )
      );

      emit( 'complete', [ ...collectedResults.value, currentResult, ...remainingResults ] );
      emit( 'update:open', false );
    } finally {
      isProcessing.value = false;
    }
  };

  const handleOpenChange = ( nextOpen: boolean ) => {
    if ( isProcessing.value ) {
      return;
    }

    emit( 'update:open', nextOpen );
  };
</script>
