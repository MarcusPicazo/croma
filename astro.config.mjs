// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import AstroPWA from '@vite-pwa/astro';
import { rm } from 'node:fs/promises';
import { BRAND } from './src/config/brand.ts';


/**
 * Dev-only routes. The Spaces editor (/spaces/editor) is injected only by
 * `astro dev`, so it never exists in a production build.
 * @returns {import('astro').AstroIntegration}
 */
const devRoutes = () => ({
  name: 'croma-dev-routes',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command === 'dev') {
        injectRoute({ pattern: '/spaces/editor', entrypoint: './src/dev/spaces-editor.astro', prerender: true });
      }
    },
    // public/spaces-media/ holds local preview videos for the editor (gitignored).
    // Videos are served from a CDN in production, so never ship that folder.
    'astro:build:done': async ({ dir }) => {
      await rm(new URL('spaces-media/', dir), { recursive: true, force: true });
    },
  },
});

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
  vite: {
    build: {
      // three.js (~520 kB min, 129 kB gz) is expected: lazy-loaded on /spaces only.
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks: (id) => {
            if (id.includes('node_modules/three/')) return 'three';
            if (id.includes('node_modules/omnitone/')) return 'omnitone';
            return undefined;
          },
        },
      },
    },
  },
  integrations: [
    devRoutes(),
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
        globIgnores: ['**/og*.png', '**/*.{mp4,webm,mov,m4v,ogv}', '**/three.*.js', '**/omnitone.*.js'],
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
            // Never cache large media (360 videos stream from the CDN).
            // NB: these functions are serialized into sw.js — keep them self-contained.
            urlPattern: ({ url }) => /\.(?:mp4|webm|mov|m4v|ogv)$/i.test(url.pathname),
            handler: 'NetworkOnly',
          },
          {
            // three.js / omnitone: cached the first time a Space is opened.
            urlPattern: ({ url }) => /\/(?:three|omnitone)\.[\w-]+\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'croma-spaces-libs', expiration: { maxEntries: 8 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/icons/space-'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'croma-posters', expiration: { maxEntries: 24 } },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
});
