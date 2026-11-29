import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const p = (f: string) => fileURLToPath(new URL(f, import.meta.url));
// Preview only: swaps the host SDK for mocks. Not part of the shipped bundle.
export default defineConfig({
  root: 'harness',
  plugins: [react()],
  resolve: { alias: [
    { find: '@kirocrew/app-sdk/ui', replacement: p('./harness/sdk-ui-mock.tsx') },
    { find: '@kirocrew/app-sdk', replacement: p('./harness/sdk-mock.tsx') },
  ] },
  server: { port: 5177 },
});
