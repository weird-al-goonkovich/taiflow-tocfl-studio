import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const isElectron = process.env.ELECTRON === 'true';
const base = process.env.VITE_BASE || (isElectron ? './' : '/');

export default defineConfig({
  base,
  plugins: [
    react(),
    ...(!isElectron
      ? [
          VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['favicon.svg', 'apple-touch-icon.svg'],
            manifest: {
              name: 'TaiFlow (台流中文) — TOCFL & Taiwan STEM Studio',
              short_name: 'TaiFlow 台流中文',
              description:
                'Local-first Taiwanese Traditional Chinese (TOCFL A1–C2), Semiconductor/Physics/Math STEM Mandarin, and A4 24x20 Hanzi PDF Studio.',
              theme_color: '#171821',
              background_color: '#F3F4F8',
              display: 'standalone',
              start_url: base,
              scope: base,
              icons: [
                {
                  src: 'pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
                {
                  src: 'pwa-512x512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'any maskable',
                },
              ],
            },
            workbox: {
              globPatterns: [
                '**/*.{js,css,html,ico,png,svg,woff2}',
                'data/cedict-tw.json',
                'data/tocfl-master-2026.json',
                'data/tbcl-2026-hanzi.json',
                'data/tbcl-2026-grammar.json',
                'data/tcml-lessons.json',
                'data/sentences-tw.json',
              ],
              maximumFileSizeToCacheInBytes: 50 * 1024 * 1024,
              runtimeCaching: [
                {
                  urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'google-fonts-css',
                    expiration: {
                      maxEntries: 10,
                      maxAgeSeconds: 60 * 60 * 24 * 365,
                    },
                  },
                },
                {
                  urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'google-fonts-webfonts',
                    expiration: {
                      maxEntries: 30,
                      maxAgeSeconds: 60 * 60 * 24 * 365,
                    },
                  },
                },
              ],
            },
          }),
        ]
      : []),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1800,
  },
});
