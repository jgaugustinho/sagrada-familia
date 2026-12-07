import axios from 'axios';

export const api = axios.create( {
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000',
  withCredentials: true,
  timeout: 10_000,
  headers: {
    'Content-Type': 'application/json'
  }
} );

const AUTH_ENDPOINTS = [ '/auth/login', '/auth/session', '/auth/logout' ];

// Global 401 hook for expired sessions; skips /auth/* routes so login/session checks handle 401 themselves.
export function registerUnauthorizedHandler( onUnauthorized: () => void ): void {
  api.interceptors.response.use(
    ( response ) => response,
    ( error: unknown ) => {
      if ( axios.isAxiosError( error ) && error.response?.status === 401 ) {
        const url = error.config?.url ?? '';
        const isAuthEndpoint = AUTH_ENDPOINTS.some( ( endpoint ) => url.startsWith( endpoint ) );
        if ( !isAuthEndpoint ) {
          onUnauthorized();
        }
      }

      return Promise.reject( error );
    }
  );
}
