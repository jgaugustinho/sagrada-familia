<template>
  <div class="space-y-2" @dragenter.prevent="handleDragEnter" @dragover.prevent="handleDragOver" @dragleave="handleDragLeave" @drop.prevent="handleDrop">
    <input type="file" accept="image/*" class="sr-only" ref="fileInputRef" @change="handleFileInputChange" />

    <!-- Empty Dropzone -->
    <div role="button" tabindex="0" aria-label="Enviar imagem do mega menu por arraste ou clique" class="rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" v-if="!modelValue" :class="[ isDragOver ? 'border-primary bg-primary/[0.08]' : error ? 'border-destructive/65 bg-destructive/[0.03] hover:border-destructive' : 'border-gold-light/55 bg-background/70 hover:border-primary/70 hover:bg-surface/40' ]" @click="triggerFilePicker" @keydown.enter.prevent="triggerFilePicker" @keydown.space.prevent="triggerFilePicker">
      <div class="mx-auto max-w-xs space-y-2">
        <span class="mx-auto size-10 rounded-2xl bg-primary/10 border border-gold-light/45 text-gold-dark flex items-center justify-center shadow-warm-sm" aria-hidden="true">
          <UploadCloud class="size-5" />
        </span>

        <p class="text-xs sm:text-sm font-semibold text-foreground">
          Arraste a imagem ou clique para enviar
        </p>

        <p class="text-[11px] text-muted-foreground leading-relaxed">
          Exibida no painel lateral do mega menu (somente desktop). JPG, PNG ou WebP até 5 MB.
        </p>
      </div>
    </div>

    <!-- Uploaded Preview (No crop/edit) -->
    <div class="space-y-2.5" v-else>
      <div class="relative h-44 w-full rounded-xl overflow-hidden border border-gold-light/35 bg-dark shadow-warm-sm">
        <img class="size-full object-cover select-none" draggable="false" :src="modelValue" :alt="categoryName ? `Imagem do mega menu de ${ categoryName }` : 'Imagem do mega menu'" />

        <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-dark-deep/75 via-transparent to-dark-deep/20" />

        <div class="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <Badge class="rounded-full bg-dark-deep/80 border border-gold-bright/40 text-gold-bright px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm">
            Mega menu &middot; Desktop
          </Badge>
        </div>

        <div class="pointer-events-none absolute inset-0 rounded-xl border-2 border-dashed border-primary bg-dark-deep/70 flex flex-col items-center justify-center gap-1.5 text-background" v-if="isDragOver">
          <UploadCloud class="size-5 text-gold-bright" aria-hidden="true" />
          <span class="text-xs font-semibold">Solte para substituir a imagem</span>
        </div>
      </div>

      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] text-muted-foreground truncate">
          Imagem vinculada ao mega menu desktop
        </span>

        <div class="flex items-center gap-1.5 shrink-0">
          <Button type="button" variant="outline" size="sm" class="h-8 rounded-lg border-gold-light/55 bg-background px-2.5 text-xs font-semibold text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="triggerFilePicker">
            <ImagePlus class="size-3.5 text-gold-dark" aria-hidden="true" />
            <span>Substituir</span>
          </Button>

          <Button type="button" variant="ghost" size="sm" class="h-8 rounded-lg px-2.5 text-xs font-semibold text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer" @click="removeImage">
            <Trash2 class="size-3.5" aria-hidden="true" />
            <span>Remover</span>
          </Button>
        </div>
      </div>
    </div>

    <p class="text-xs font-medium text-destructive" v-if="error">
      {{ error }}
    </p>
  </div>
</template>

<script setup lang="ts">
  import { ref } from 'vue';
  import { ImagePlus, Trash2, UploadCloud } from '@lucide/vue';
  import { toast } from 'vue-sonner';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';

  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

  defineProps<{
    modelValue: string;
    categoryName?: string;
    error?: string;
  }>();

  const emit = defineEmits<{
    'update:modelValue': [ url: string ];
  }>();

  const fileInputRef = ref<HTMLInputElement | null>( null );
  const isDragOver = ref<boolean>( false );

  const triggerFilePicker = () => {
    fileInputRef.value?.click();
  };

  const processFile = ( file: File ) => {
    if ( !file.type.startsWith( 'image/' ) ) {
      toast.error( 'Selecione um arquivo de imagem válido (JPG, PNG ou WebP).' );
      return;
    }

    if ( file.size > MAX_IMAGE_BYTES ) {
      toast.error( 'A imagem deve ter no máximo 5 MB.' );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if ( typeof reader.result === 'string' ) {
        emit( 'update:modelValue', reader.result );
      }
    };
    reader.readAsDataURL( file );
  };

  const handleFileInputChange = ( event: Event ) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[ 0 ];
    if ( file ) {
      processFile( file );
    }
    input.value = '';
  };

  const hasDroppedFiles = ( event: DragEvent ): boolean => {
    return Boolean( event.dataTransfer?.types && Array.from( event.dataTransfer.types ).includes( 'Files' ) );
  };

  const handleDragEnter = ( event: DragEvent ) => {
    if ( hasDroppedFiles( event ) ) {
      isDragOver.value = true;
    }
  };

  const handleDragOver = ( event: DragEvent ) => {
    if ( hasDroppedFiles( event ) ) {
      isDragOver.value = true;
    }
  };

  const handleDragLeave = ( event: DragEvent ) => {
    const currentTarget = event.currentTarget as HTMLElement | null;
    const related = event.relatedTarget as Node | null;
    if ( currentTarget && related && currentTarget.contains( related ) ) {
      return;
    }

    isDragOver.value = false;
  };

  const handleDrop = ( event: DragEvent ) => {
    isDragOver.value = false;
    const file = event.dataTransfer?.files?.[ 0 ];
    if ( file ) {
      processFile( file );
    }
  };

  const removeImage = () => {
    emit( 'update:modelValue', '' );
  };
</script>
