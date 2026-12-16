import { computed, onBeforeUnmount, reactive, ref, watch, type Ref } from 'vue';
import { toast } from 'vue-sonner';
import { createDefaultAiFieldSelection, createEmptyAiGeneratedFlags, PRODUCT_AI_FIELDS, PRODUCT_AI_MAX_REFERENCE_IMAGES, type AiApplyFieldPayload, type AiFieldKey, type AiFieldSelection, type AiGeneratedFieldFlags, type GenerateProductAiResponseDto, type ProductCategoryAssignmentDto } from '@sagrada-familia/contracts';
import { extractApiErrorInfo } from '@/lib/api';
import { generateProductAiSuggestionsApi } from '@/lib/product-ai-api';
import type { PendingImageUpload } from '@/lib/product-editor';

export type AiDialogStep = 'configure' | 'generating' | 'results';

export interface AiGalleryImageOption {
  id: string;
  persistedId: number | null;
  pendingUpload: PendingImageUpload | null;
  url: string;
  label: string;
  isCover: boolean;
}

export interface ProductAiCurrentValues {
  shortDescription: string;
  longDescriptionHtml: string;
  seoTitle: string;
  seoDescription: string;
  categories: ProductCategoryAssignmentDto[];
}

export interface UseProductAiGeneratorOptions {
  open: Ref<boolean>;
  productName: Ref<string>;
  galleryImages: Ref<readonly AiGalleryImageOption[]>;
  currentValues: Ref<ProductAiCurrentValues>;
  fieldLabels: Record<AiFieldKey, string>;
  onApplyField: ( payload: AiApplyFieldPayload ) => void;
}

interface AiGenerationStage {
  delayMs: number;
  progress: number;
  message: string;
}

const AI_GENERATION_FIRST_MESSAGE = 'Enviando dados do produto para o servidor...';

const AI_GENERATION_STAGES: readonly AiGenerationStage[] = [
  { delayMs: 350, progress: 15, message: AI_GENERATION_FIRST_MESSAGE },
  { delayMs: 1400, progress: 35, message: 'Consultando o serviço de inteligência artificial...' },
  { delayMs: 3200, progress: 55, message: 'Aguardando geração das sugestões pela IA...' },
  { delayMs: 6000, progress: 70, message: 'Validando e organizando a resposta...' }
];

// The API reports no real progress, so after the last stage the bar creeps toward a ceiling it never passes.
const AI_PROGRESS_CEILING = 95;
const AI_PROGRESS_CREEP_INTERVAL_MS = 1000;
const AI_PROGRESS_CREEP_RATIO = 0.06;
// Long enough to see every field marked as done before the results replace the progress screen.
const AI_RESULTS_REVEAL_DELAY_MS = 600;

const AI_GENERATION_DONE_MESSAGE = 'Sugestões recebidas com sucesso!';
const AI_REQUEST_ERROR_FALLBACK = 'Não foi possível concluir a geração com IA. Tente novamente.';

const STEP_ORDER: Record<AiDialogStep, number> = {
  configure: 0,
  generating: 1,
  results: 2
};

export const useProductAiGenerator = ( options: UseProductAiGeneratorOptions ) => {
  const step = ref<AiDialogStep>( 'configure' );
  const selectedGalleryIds = ref<string[]>( [] );
  const additionalInfo = ref<string>( '' );
  const selectedFields = reactive<AiFieldSelection>( createDefaultAiFieldSelection() );
  const progressPercent = ref<number>( 0 );
  const currentStageMessage = ref<string>( AI_GENERATION_FIRST_MESSAGE );
  const result = ref<GenerateProductAiResponseDto | null>( null );
  const appliedFields = reactive<AiGeneratedFieldFlags>( createEmptyAiGeneratedFlags() );

  let generationTimers: number[] = [];
  let progressCreepInterval: number | undefined;
  let activeAbortController: AbortController | null = null;
  let generationRunId = 0;

  const selectedImages = computed<AiGalleryImageOption[]>( () => {
    const galleryById = new Map( options.galleryImages.value.map( ( img ) => [ img.id, img ] ) );
    return selectedGalleryIds.value
      .map( ( id ) => galleryById.get( id ) )
      .filter( ( img ): img is AiGalleryImageOption => Boolean( img ) );
  } );

  const selectedGalleryIdSet = computed<Set<string>>( () => {
    return new Set( selectedImages.value.map( ( img ) => img.id ) );
  } );

  const isGalleryImageSelected = ( galleryImageId: string ): boolean => {
    return selectedGalleryIdSet.value.has( galleryImageId );
  };

  const remainingImageSlots = computed<number>( () => {
    return Math.max( 0, PRODUCT_AI_MAX_REFERENCE_IMAGES - selectedImages.value.length );
  } );

  const trimmedProductName = computed<string>( () => options.productName.value.trim() || 'Produto sem nome' );

  const selectedFieldKeys = computed<AiFieldKey[]>( () => {
    return PRODUCT_AI_FIELDS.filter( ( key ) => selectedFields[ key ] );
  } );

  const selectedFieldCount = computed<number>( () => selectedFieldKeys.value.length );
  const allFieldsSelected = computed<boolean>( () => selectedFieldCount.value === PRODUCT_AI_FIELDS.length );

  const hasExistingShortDescription = computed<boolean>( () => options.currentValues.value.shortDescription.trim().length > 0 );
  const hasExistingLongDescription = computed<boolean>( () => {
    const plain = options.currentValues.value.longDescriptionHtml.replace( /<[^>]*>/g, '' ).trim();
    return plain.length > 0;
  } );
  const hasExistingSeoTitle = computed<boolean>( () => options.currentValues.value.seoTitle.trim().length > 0 );
  const hasExistingSeoDescription = computed<boolean>( () => options.currentValues.value.seoDescription.trim().length > 0 );
  const hasExistingCategories = computed<boolean>( () => options.currentValues.value.categories.length > 0 );

  const effectiveCurrentSeoTitle = computed<string>( () => {
    const explicitTitle = options.currentValues.value.seoTitle.trim();
    if ( explicitTitle ) {
      return explicitTitle;
    }

    const cleanName = options.productName.value.trim();
    return cleanName ? `${ cleanName } | Sagrada Família` : '';
  } );

  const isSeoTitleUnchanged = computed<boolean>( () => {
    const suggestedTitle = result.value?.seoTitle?.trim();
    if ( !suggestedTitle ) {
      return false;
    }

    return suggestedTitle === effectiveCurrentSeoTitle.value;
  } );

  const canAcceptCategories = computed<boolean>( () => {
    return Boolean( result.value?.categories && result.value.categories.assignments.length > 0 );
  } );

  const categoriesMetaLabel = computed<string>( () => {
    const categories = result.value?.categories;
    if ( !categories ) {
      return '';
    }

    const existingCount = categories.existing.length;
    const newCount = categories.newCategories.length;
    return `${ existingCount } ${ existingCount === 1 ? 'existente' : 'existentes' } · ${ newCount } ${ newCount === 1 ? 'nova' : 'novas' }`;
  } );

  const buildApplyPayload = ( key: AiFieldKey ): AiApplyFieldPayload | null => {
    const generated = result.value;
    if ( !generated ) {
      return null;
    }

    switch ( key ) {
      case 'seoTitle':
        return generated.seoTitle !== undefined && !isSeoTitleUnchanged.value ? { field: key, value: generated.seoTitle } : null;
      case 'categories':
        return generated.categories?.assignments.length
          ? { field: key, value: generated.categories.assignments.map( ( item ) => ( { ...item, subCategoryIds: [ ...item.subCategoryIds ] } ) ) }
          : null;
      default: {
        const value = generated[ key ];
        return value !== undefined ? { field: key, value } : null;
      }
    }
  };

  const applicableKeys = computed<AiFieldKey[]>( () => PRODUCT_AI_FIELDS.filter( ( key ) => buildApplyPayload( key ) !== null ) );

  const applicableFieldCount = computed<number>( () => applicableKeys.value.length );
  const appliedCount = computed<number>( () => {
    return applicableKeys.value.filter( ( key ) => appliedFields[ key ] ).length;
  } );
  const remainingApplicableCount = computed<number>( () => applicableFieldCount.value - appliedCount.value );

  const clearScheduledTimers = () => {
    for ( const timerId of generationTimers ) {
      window.clearTimeout( timerId );
    }
    generationTimers = [];
    window.clearInterval( progressCreepInterval );
  };

  const startProgressCreep = () => {
    progressCreepInterval = window.setInterval( () => {
      progressPercent.value += ( AI_PROGRESS_CEILING - progressPercent.value ) * AI_PROGRESS_CREEP_RATIO;
    }, AI_PROGRESS_CREEP_INTERVAL_MS );
  };

  const clearGenerationTimers = () => {
    generationRunId += 1;
    if ( activeAbortController ) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    clearScheduledTimers();
  };

  const resetAppliedFields = () => {
    Object.assign( appliedFields, createEmptyAiGeneratedFlags() );
  };

  const syncSelectionWithGalleryOnOpen = () => {
    const validGalleryIds = new Set( options.galleryImages.value.map( ( img ) => img.id ) );
    const pruned = selectedGalleryIds.value.filter( ( id ) => validGalleryIds.has( id ) );

    if ( pruned.length === 0 && options.galleryImages.value.length > 0 ) {
      const cover = options.galleryImages.value.find( ( img ) => img.isCover ) ?? options.galleryImages.value[ 0 ];
      if ( cover ) {
        selectedGalleryIds.value = [ cover.id ];
        return;
      }
    }

    selectedGalleryIds.value = pruned;
  };

  const resetDialogForOpen = () => {
    clearGenerationTimers();
    syncSelectionWithGalleryOnOpen();
    step.value = 'configure';
    progressPercent.value = 0;
    result.value = null;
    resetAppliedFields();
  };

  watch( options.open, ( isOpen ) => {
    if ( isOpen ) {
      resetDialogForOpen();
      return;
    }

    clearGenerationTimers();
  } );

  onBeforeUnmount( () => {
    clearGenerationTimers();
  } );

  const isStepCompleted = ( targetStep: AiDialogStep ): boolean => {
    return STEP_ORDER[ targetStep ] < STEP_ORDER[ step.value ];
  };

  const toggleGalleryImage = ( galleryImageId: string ) => {
    if ( isGalleryImageSelected( galleryImageId ) ) {
      selectedGalleryIds.value = selectedGalleryIds.value.filter( ( id ) => id !== galleryImageId );
      return;
    }

    if ( remainingImageSlots.value === 0 ) {
      toast.info( `Limite de ${ PRODUCT_AI_MAX_REFERENCE_IMAGES } imagens de referência atingido` );
      return;
    }

    selectedGalleryIds.value = [ ...selectedGalleryIds.value, galleryImageId ];
  };

  const clearReferenceImages = () => {
    selectedGalleryIds.value = [];
  };

  const setFieldSelected = ( key: AiFieldKey, checked: boolean ) => {
    selectedFields[ key ] = checked;
  };

  const toggleAllFields = () => {
    const nextValue = !allFieldsSelected.value;
    for ( const key of PRODUCT_AI_FIELDS ) {
      selectedFields[ key ] = nextValue;
    }
  };

  const startGeneration = async () => {
    if ( selectedFieldCount.value === 0 ) {
      return;
    }

    clearGenerationTimers();
    const runId = generationRunId;
    const abortController = new AbortController();
    activeAbortController = abortController;

    step.value = 'generating';
    progressPercent.value = 5;
    currentStageMessage.value = AI_GENERATION_FIRST_MESSAGE;
    result.value = null;
    resetAppliedFields();

    const snapshotFields: AiFieldSelection = { ...selectedFields };
    const snapshotName = options.productName.value;
    const snapshotInfo = additionalInfo.value;
    const snapshotImages = selectedImages.value.map( ( image ) => ( {
      persistedId: image.persistedId,
      pendingUpload: image.pendingUpload
    } ) );

    for ( const stage of AI_GENERATION_STAGES ) {
      const timerId = window.setTimeout( () => {
        if ( runId !== generationRunId ) {
          return;
        }

        progressPercent.value = stage.progress;
        currentStageMessage.value = stage.message;
      }, stage.delayMs );

      generationTimers.push( timerId );
    }

    const lastStageDelayMs = Math.max( ...AI_GENERATION_STAGES.map( ( stage ) => stage.delayMs ) );
    generationTimers.push( window.setTimeout( startProgressCreep, lastStageDelayMs ) );

    try {
      const generated = await generateProductAiSuggestionsApi(
        {
          productName: snapshotName,
          additionalInfo: snapshotInfo,
          fields: snapshotFields,
          selectedImages: snapshotImages
        },
        abortController.signal
      );

      if ( runId !== generationRunId ) {
        return;
      }

      clearScheduledTimers();
      activeAbortController = null;
      progressPercent.value = 100;
      currentStageMessage.value = AI_GENERATION_DONE_MESSAGE;
      result.value = generated;

      const finishTimer = window.setTimeout( () => {
        if ( runId !== generationRunId ) {
          return;
        }

        step.value = 'results';
      }, AI_RESULTS_REVEAL_DELAY_MS );
      generationTimers.push( finishTimer );
    } catch ( error ) {
      // Cancelling or closing the dialog bumps generationRunId, so a stale or aborted request stops here.
      if ( runId !== generationRunId ) {
        return;
      }

      clearScheduledTimers();
      activeAbortController = null;
      progressPercent.value = 0;
      step.value = 'configure';

      const { message } = extractApiErrorInfo( error, AI_REQUEST_ERROR_FALLBACK );
      toast.error( 'Não foi possível gerar as sugestões', { description: message } );
    }
  };

  const cancelGeneration = () => {
    clearGenerationTimers();
    progressPercent.value = 0;
    step.value = 'configure';
  };

  const returnToConfigure = () => {
    clearGenerationTimers();
    step.value = 'configure';
  };

  const emitFieldApply = ( key: AiFieldKey ): boolean => {
    const payload = buildApplyPayload( key );
    if ( !payload ) {
      return false;
    }

    options.onApplyField( payload );
    appliedFields[ key ] = true;
    return true;
  };

  const acceptField = ( key: AiFieldKey ) => {
    if ( appliedFields[ key ] ) {
      return;
    }

    if ( emitFieldApply( key ) ) {
      toast.success( `${ options.fieldLabels[ key ] } aplicado ao produto` );
    }
  };

  const acceptAllRemaining = () => {
    let appliedNow = 0;
    for ( const key of applicableKeys.value ) {
      if ( !appliedFields[ key ] && emitFieldApply( key ) ) {
        appliedNow += 1;
      }
    }

    if ( appliedNow > 0 ) {
      toast.success( appliedNow === 1 ? 'Sugestão aplicada ao produto' : `${ appliedNow } sugestões aplicadas ao produto` );
    }
  };

  return { step, selectedImages, remainingImageSlots, additionalInfo, selectedFields, progressPercent, currentStageMessage, result, appliedFields, trimmedProductName, selectedFieldCount, allFieldsSelected, hasExistingShortDescription, hasExistingLongDescription, hasExistingSeoTitle, hasExistingSeoDescription, hasExistingCategories, isSeoTitleUnchanged, canAcceptCategories, categoriesMetaLabel, applicableFieldCount, appliedCount, remainingApplicableCount, isStepCompleted, isGalleryImageSelected, toggleGalleryImage, clearReferenceImages, setFieldSelected, toggleAllFields, startGeneration, cancelGeneration, returnToConfigure, acceptField, acceptAllRemaining };
};
