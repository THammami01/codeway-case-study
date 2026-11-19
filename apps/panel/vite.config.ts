import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [vue()],
  // The repo's one .env. Only VITE_* settings and the Auth emulator's address reach the browser.
  envDir: '../..',
  envPrefix: ['VITE_', 'FIREBASE_AUTH_EMULATOR_HOST'],
  server: {
    // The admin API only accepts calls from this address (CORS_ORIGINS), so never switch ports.
    port: 5173,
    strictPort: true,
    proxy: { '/v1': 'http://localhost:3001' },
  },
});
