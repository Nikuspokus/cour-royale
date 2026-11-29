// https://nuxt.com/docs/api/configuration/nuxt-config
// '/' en local, '/cour-royale/' sur GitHub Pages (voir .github/workflows/deploy.yml)
const baseURL = process.env.NUXT_APP_BASE_URL || '/'

export default defineNuxtConfig({
  ssr: false,
  compatibilityDate: '2025-07-15',
  future: {
    compatibilityVersion: 4,
  },
  devtools: { enabled: true },
  modules: [
    '@pinia/nuxt',
    '@nuxtjs/tailwindcss',
    '@vueuse/nuxt',
    '@nuxtjs/supabase',
    '@vite-pwa/nuxt'
  ],
  // PWA : installable depuis le navigateur (icône, plein écran, mise à jour auto)
  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'Cour Royale',
      short_name: 'Cour Royale',
      description: 'Le forum de la Cour : proclamations, plis scellés et chroniques de Lady Vermeil.',
      lang: 'fr',
      theme_color: '#1B1B1B',
      background_color: '#1B1B1B',
      display: 'standalone',
      orientation: 'portrait',
      icons: [
        { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
      ]
    },
    workbox: {
      // Précache léger : le code seulement ; les images sont mises en cache à la volée
      globPatterns: ['**/*.{js,css,html,ico,svg}', 'pwa-*.png'],
      runtimeCaching: [
        {
          urlPattern: ({ request }) => request.destination === 'image',
          handler: 'CacheFirst',
          options: { cacheName: 'cour-images', expiration: { maxEntries: 120, maxAgeSeconds: 30 * 24 * 3600 } }
        },
        {
          urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/,
          handler: 'StaleWhileRevalidate',
          options: { cacheName: 'cour-fonts' }
        }
      ]
    },
    client: { installPrompt: true }
  },
  // Auth + base de données : Supabase (remplace Firebase/VueFire)
  // Variables lues au build : SUPABASE_URL et SUPABASE_KEY (clé anon/publishable)
  supabase: {
    redirect: false,          // on garde notre middleware `auth` (pages publiques possibles)
    useSsrCookies: false,     // app 100 % SPA : session en localStorage
    types: false,
    clientOptions: {
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true }
    }
  },
  app: {
    head: {
      title: 'Cour Royale',
      // viewport-fit=cover : nécessaire pour env(safe-area-inset-*) sur iPhone
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      meta: [
        { name: 'theme-color', content: '#1B1B1B' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' }
      ],
      link: [
        { rel: 'apple-touch-icon', href: `${baseURL}apple-touch-icon.png` },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Noto+Serif:ital,wght@0,400;0,700;0,900;1,400&family=Newsreader:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400&family=Work+Sans:wght@400;600&family=Pinyon+Script&family=Special+Elite&display=swap' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap' }
      ]
    }
  }
})
