// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import AstroPWA from '@vite-pwa/astro';
import { BRAND } from './src/config/brand.ts';

const VIDEO = /\.(?:mp4|webm|mov|m4v|ogv)$/i;

export default defineConfig({
  site: BRAND.siteUrl,
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'es'],
    routing: { prefixDefaultLocale: false },
  },
  build: {
    inlineStylesheets: 'auto',
  },
  integrations: [
    react(),
    sitemap({
      i18n: { defaultLocale: 'en', locales: { en: 'en', es: 'es' } },
      filter: (page) => !/\/(thanks|404)\/?$/.test(new URL(page).pathname),
    }),
    AstroPWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: `${BRAND.name} — ${BRAND.tagline.en}`,
        short_name: BRAND.shortName,
        description: BRAND.description.en,
        lang: 'en',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: BRAND.colors.background,
        theme_color: BRAND.colors.theme,
        categories: ['music', 'entertainment', 'art'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the app shell: JS (engine included), CSS, fonts, icons.
        // HTML is NOT precached — it's served network-first (below).
        globPatterns: ['**/*.{js,css,woff2,svg,png,ico}'],
        globIgnores: ['**/og*.png', '**/*.{mp4,webm,mov,m4v,ogv}'],
        maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'croma-pages',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 24, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            // Never cache large media.
            urlPattern: ({ url }) => VIDEO.test(url.pathname),
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
});
