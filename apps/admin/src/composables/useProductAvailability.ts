import { onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue';
import { PRODUCT_SLUG_MAX_LENGTH, PRODUCT_SLUG_REGEX, type ProductDetailDto } from '@sagrada-familia/contracts';
import type { AvailabilityState, ProductEditorState } from '@/lib/product-editor';
import { checkProductAvailabilityApi } from '@/lib/products-api';

const AVAILABILITY_DEBOUNCE_MS = 350;

export interface UseProductAvailabilityOptions {
  form: ProductEditorState;
  productId: ComputedRef<number | null>;
  loadedProduct: Ref<ProductDetailDto | null>;
  isLoading: Ref<boolean>;
  notFound: Ref<boolean>;
  isSuppressingSync: Ref<boolean>;
}

interface DebouncedChecker<T> {
  schedule: ( key: string, run: () => Promise<T>, onResult: ( result: T ) => void, onReset: () => void ) => void;
  cancel: () => void;
}

function createDebouncedChecker<T>(): DebouncedChecker<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let seq = 0;

  const cancel = () => {
    seq += 1;
    if ( timer !== null ) {
      clearTimeout( timer );
      timer = null;
    }
  };

  const schedule = (
    key: string,
    run: () => Promise<T>,
    onResult: ( result: T ) => void,
    onReset: () => void
  ) => {
    cancel();
    const currentSeq = seq;
    const capturedKey = key;

    timer = setTimeout( async () => {
      try {
        const result = await run();
        if ( currentSeq !== seq || capturedKey !== key ) {
          return;
        }
        onResult( result );
      } catch {
        if ( currentSeq === seq ) {
          onReset();
        }
      }
    }, AVAILABILITY_DEBOUNCE_MS );
  };

  return { schedule, cancel };
}

export function useProductAvailability( {
  form,
  productId,
  loadedProduct,
  isLoading,
  notFound,
  isSuppressingSync
}: UseProductAvailabilityOptions ) {
  const slugAvailability = ref<AvailabilityState>( 'idle' );

  const slugChecker = createDebouncedChecker<boolean>();

  const clearTimers = () => {
    slugChecker.cancel();
  };

  const reset = () => {
    clearTimers();
    slugAvailability.value = 'idle';
  };

  onScopeDispose( clearTimers );

  // Live debounced slug availability check
  watch( [ () => form.slug, isLoading, notFound ], ( [ rawSlug, loading, missing ] ) => {
    slugChecker.cancel();

    if ( isSuppressingSync.value || loading || missing ) {
      return;
    }

    const trimmed = rawSlug.trim().toLowerCase();
    if ( !trimmed || trimmed.length > PRODUCT_SLUG_MAX_LENGTH || !PRODUCT_SLUG_REGEX.test( trimmed ) ) {
      slugAvailability.value = 'idle';
      return;
    }

    if ( loadedProduct.value && trimmed === loadedProduct.value.slug.trim().toLowerCase() ) {
      slugAvailability.value = 'idle';
      return;
    }

    slugAvailability.value = 'idle';
    const excludeProductId = productId.value ?? undefined;

    slugChecker.schedule(
      trimmed,
      async () => {
        slugAvailability.value = 'checking';
        const res = await checkProductAvailabilityApi( { slug: trimmed, excludeProductId } );
        return res.slugAvailable !== false;
      },
      ( available ) => {
        if ( form.slug.trim().toLowerCase() === trimmed ) {
          slugAvailability.value = available ? 'available' : 'taken';
        }
      },
      () => {
        slugAvailability.value = 'idle';
      }
    );
  } );

  return {
    slugAvailability,
    clearTimers,
    reset
  };
}
