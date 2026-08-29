import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { VitePWA } from 'vite-plugin-pwa'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'icon.svg'],
      manifest: {
        id: '/',
        name: 'ElevateCV — Free Open-Source Resume Builder',
        short_name: 'ElevateCV',
        description: 'Free, open-source, 100% local resume builder. 52 ATS-ready templates, a built-in ATS score, PDF résumé import, and PDF / Word / JSON export — no account, fully offline.',
        categories: ['productivity', 'business', 'utilities'],
        theme_color: '#d4982f',
        background_color: '#0b0f1a',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          // Concrete PNG sizes — required before Chrome offers "Install app".
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Fonts are self-hosted. The core app shell is precached below, while font binaries,
        // PDF export fonts, OCR engine assets, and semantic models are cached on-demand via
        // runtimeCaching (CacheFirst) so the initial SW precache installs instantly and works 100% offline.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,icc}'],
        globIgnores: ['**/ocr/**', '**/semantic/**', '**/semantic.worker-*.js', '**/fonts-pdf/**', '**/fonts/**'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        // The print route renders client-side; never serve the SPA shell for it from cache wrongly.
        navigateFallbackDenylist: [/^\/print\//],
        runtimeCaching: [
          {
            urlPattern: /^\/fonts\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fonts-cache',
              expiration: {
                maxEntries: 150,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^\/fonts-pdf\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pdf-fonts-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^\/ocr\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'ocr-assets-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^\/semantic\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'semantic-assets-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      // Keep the dev server untouched; the service worker only ships in builds.
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    dedupe: ['react', 'react-dom'],
  },
  css: {
    postcss: {},
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    open: false,
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {
      ignored: ['**/public/ocr/**', '**/public/semantic/**', '**/public/fonts-pdf/**', '**/scripts/**'],
    },
    warmup: {
      clientFiles: [
        './src/main.tsx',
        './src/app/router.tsx',
        './src/app/RootLayout.tsx',
        './src/index.css',
      ],
    },
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      'react-router-dom',
      'antd',
      '@ant-design/icons',
      'lucide-react',
      'zustand',
      'clsx',
      'tailwind-merge',
      'idb-keyval',
      'pdf-lib',
      '@pdf-lib/fontkit',
      'docx',
      'pako',
      'tesseract.js',
      'pdfjs-dist',
    ],
    exclude: [
      '@xenova/transformers',
    ],
  },
  build: {
    target: 'es2021',
    minify: 'esbuild',
    cssMinify: 'esbuild',
    reportCompressedSize: false,
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    cssCodeSplit: true,
    modulePreload: {
      polyfill: false,
    },
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-ui': ['antd', '@ant-design/icons', 'lucide-react', 'clsx', 'tailwind-merge'],
          'vendor-editor': ['@tiptap/react', '@tiptap/starter-kit', '@tiptap/extension-link', '@tiptap/extension-placeholder', '@tiptap/extension-underline'],
          'vendor-dnd': ['@dnd-kit/core', '@dnd-kit/sortable', '@dnd-kit/utilities', '@dnd-kit/modifiers'],
          'vendor-motion': ['framer-motion'],
          'vendor-export': ['docx', 'pdf-lib', '@pdf-lib/fontkit'],
          'vendor-ai': ['@xenova/transformers'],
          'vendor-pdfjs': ['pdfjs-dist'],
        },
      },
    },
  },
})
