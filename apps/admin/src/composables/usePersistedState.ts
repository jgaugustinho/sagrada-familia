import { ref, watch, type Ref } from 'vue';

const readStoredValue = <T>( storageKey: string, fallback: T ): T => {
  if ( typeof window === 'undefined' ) {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem( storageKey );
    if ( raw === null ) {
      return fallback;
    }

    return JSON.parse( raw ) as T;
  } catch {
    return fallback;
  }
};

export const usePersistedState = <T>( storageKey: string, defaultValue: T ): Ref<T> => {
  const state = ref( readStoredValue<T>( storageKey, defaultValue ) ) as Ref<T>;

  watch( state, ( nextValue ) => {
    if ( typeof window === 'undefined' ) {
      return;
    }

    try {
      window.localStorage.setItem( storageKey, JSON.stringify( nextValue ) );
    } catch {
      // Ignore storage quota or private-mode errors gracefully
    }
  } );

  return state;
};
