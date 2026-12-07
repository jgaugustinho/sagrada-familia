import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { api } from '@/lib/api';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
}

export const useAuthStore = defineStore( 'auth', () => {
  const user = ref<AuthUser | null>( null );
  const initialized = ref( false );

  const isAuthenticated = computed( () => user.value !== null );

  // Deduplicate concurrent session checks (e.g. router guard + component mount).
  let pendingSession: Promise<AuthUser | null> | null = null;

  async function fetchSession(): Promise<AuthUser | null> {
    if ( pendingSession ) {
      return pendingSession;
    }

    pendingSession = ( async () => {
      try {
        const { data } = await api.get<AuthUser>( '/auth/session' );
        user.value = data;
        return data;
      } catch {
        // 401 (no/expired cookie) or unreachable API both fail closed to unauthenticated
        // so navigation guards can redirect cleanly to /login instead of crashing.
        user.value = null;
        return null;
      } finally {
        initialized.value = true;
        pendingSession = null;
      }
    } )();

    return pendingSession;
  }

  async function login( email: string, password: string, rememberMe = false ): Promise<AuthUser> {
    const { data } = await api.post<AuthUser>( '/auth/login', { email, password, rememberMe } );
    user.value = data;
    initialized.value = true;
    return data;
  }

  async function logout(): Promise<void> {
    await api.post( '/auth/logout' );
    user.value = null;
    initialized.value = true;
  }

  function clearSession(): void {
    user.value = null;
    initialized.value = true;
  }

  return { user, initialized, isAuthenticated, fetchSession, login, logout, clearSession };
} );
