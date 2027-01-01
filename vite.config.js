import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('three/build/three.webgpu') || id.includes('three/build/three.tsl')) {
            return 'three-webgpu';
          }
          if (id.includes('node_modules/three')) {
            return 'three';
          }
          if (id.includes('node_modules/lucide')) {
            return 'lucide';
          }
        },
      },
    },
  },
});
