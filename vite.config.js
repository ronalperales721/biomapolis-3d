import { defineConfig } from 'vite';

/**
 * Configuración de Vite preparada para despliegue permanente en GitHub Pages (subruta),
 * Netlify o cualquier hosting estático mediante base relativa './' y separación de Three.js.
 */
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          'three-vendor': ['three'],
        },
      },
    },
  },
});
