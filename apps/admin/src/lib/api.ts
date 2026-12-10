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

export interface ExtractedApiErrorInfo {
  status?: number;
  message: string;
  field?: string;
  conflictedSku?: string;
}

export function extractApiErrorInfo( error: unknown, fallback: string ): ExtractedApiErrorInfo {
  if ( axios.isAxiosError( error ) ) {
    const data = error.response?.data as {
      message?: string | string[];
      field?: string;
      conflictedSku?: string;
    } | undefined;

    let message = fallback;
    if ( Array.isArray( data?.message ) && data.message.length > 0 ) {
      message = data.message[ 0 ] ?? fallback;
    } else if ( typeof data?.message === 'string' && data.message.trim().length > 0 ) {
      message = data.message;
    }

    return {
      status: error.response?.status,
      message,
      field: data?.field,
      conflictedSku: data?.conflictedSku
    };
  }

  return { message: fallback };
}
