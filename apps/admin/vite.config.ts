import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueDevTools from 'vite-plugin-vue-devtools';

// https://vite.dev/config/
export default defineConfig( {
  // Load env files from the monorepo root so all apps share one .env.
  // Vite still only exposes VITE_* variables to browser code.
  envDir: fileURLToPath( new URL( '../..', import.meta.url ) ),
  plugins: [
    vue(),
    vueDevTools()
  ],
  resolve: {
    alias: {
      '@': fileURLToPath( new URL( './src', import.meta.url ) )
    }
  }
} );
