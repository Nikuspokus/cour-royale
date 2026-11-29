<template>
  <div class="min-h-screen bg-royal-ink flex flex-col items-center justify-center gap-6 text-center p-6">
    <span class="material-symbols-outlined text-6xl text-primary animate-pulse">history_edu</span>
    <p class="font-headline italic text-2xl text-primary-container">{{ message }}</p>
    <NuxtLink v-if="failed" to="/login" class="font-label text-xs uppercase tracking-[0.3em] text-primary underline">
      Retenter l'entrée
    </NuxtLink>
  </div>
</template>

<script setup>
// Page de retour après Google : Supabase échange le code PKCE contre une session
// (detectSessionInUrl), puis on redirige vers la page demandée.
const user = useSupabaseUser()
const supabase = useSupabaseClient()
const route = useRoute()

const failed = ref(Boolean(route.query.error))
const message = ref(failed.value ? "Les portes du Palais sont restées closes." : "Le chambellan vérifie vos lettres de noblesse...")

const destination = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
  ? route.query.redirect
  : '/hall'

watch(user, (u) => { if (u) navigateTo(destination, { replace: true }) }, { immediate: true })

onMounted(async () => {
  // Filet de sécurité si l'état réactif n'est pas encore à jour
  const { data } = await supabase.auth.getSession()
  if (data.session) navigateTo(destination, { replace: true })
  else if (!failed.value) {
    setTimeout(() => {
      if (!user.value) {
        failed.value = true
        message.value = "Les portes du Palais sont restées closes."
      }
    }, 8000)
  }
})

definePageMeta({ layout: false })
</script>
