import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // host: true lets the phone on the same Wi-Fi open the app at http://<laptop-ip>:5173
    host: true,
    // Every request to /api/... is forwarded to the Express server.
    // The browser thinks everything comes from one place, so we don't need CORS.
    proxy: {
      '/api': 'http://localhost:3000',
      '/api-docs': 'http://localhost:3000'
    }
  }
});
