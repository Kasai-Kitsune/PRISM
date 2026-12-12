import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative URLs allow this app to work at / on localhost and /<repo>/ on GitHub Pages.
  base: './',
  plugins: [react()],
  server: { host: '0.0.0.0', port: 3001, strictPort: true },
  preview: { host: '0.0.0.0', port: 3001, strictPort: true },
});
