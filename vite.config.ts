import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
const CSP = "default-src 'self'; connect-src 'self' https://api.anthropic.com https://www.alphavantage.co; style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'";
export default defineConfig({
  base: './',
  plugins: [
    react(),
    { name: 'csp', apply: 'build', transformIndexHtml: h => h.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`) },
    VitePWA({
      registerType: 'autoUpdate', injectRegister: 'script-defer',
      manifest: {
        name: 'Finanz-Cockpit', short_name: 'Finanzen', lang: 'de', start_url: './', scope: './', display: 'standalone', background_color: '#f4f6f4', theme_color: '#14594f',
        icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png}'], maximumFileSizeToCacheInBytes: 6e6,
        runtimeCaching: [{ urlPattern: ({ url }) => url.pathname.endsWith('/markt.json'), handler: 'NetworkFirst', options: { cacheName: 'markt' } }],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
