// https://nuxt.com/docs/api/configuration/nuxt-config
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
    '@nuxtjs/supabase'
  ],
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
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Noto+Serif:ital,wght@0,400;0,700;0,900;1,400&family=Newsreader:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400&family=Work+Sans:wght@400;600&family=Pinyon+Script&family=Special+Elite&display=swap' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap' }
      ]
    }
  }
})
