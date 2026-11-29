import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Externals exactly as https://kiro.dev/docs/crew/apps/build-first-app lists them: the dashboard host provides these at runtime.
export default defineConfig({
  plugins: [react()],
  build: {
    lib: { entry: 'src/App.tsx', formats: ['es'], fileName: () => 'index.mjs' },
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime', 'lucide-react', /^@kirocrew\/app-sdk/],
    },
    outDir: 'dist',
    emptyOutDir: true,
  },
});
