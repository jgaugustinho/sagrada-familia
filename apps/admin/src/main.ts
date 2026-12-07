import App from './App.vue';
import router from './router';
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { registerUnauthorizedHandler } from './lib/api';
import { useAuthStore } from './stores/auth';
import '@sagrada-familia/ui/shared-styles.css';
import './assets/main.css';

const app = createApp( App );
const pinia = createPinia();

app.use( pinia );
app.use( router );

// Wired here instead of inside api.ts to avoid a circular import between api, router, and the auth store.
registerUnauthorizedHandler( () => {
  const auth = useAuthStore( pinia );
  auth.clearSession();

  if ( router.currentRoute.value.name !== 'login' ) {
    const currentPath = router.currentRoute.value.fullPath;
    void router.push( {
      name: 'login',
      query: currentPath !== '/dashboard' ? { redirect: currentPath } : undefined
    } );
  }
} );

app.mount( '#app' );
