<template>
  <div class="salle-de-bal min-h-screen bg-surface-container-low pb-32">
    <!-- Immersive Header -->
    <header class="h-64 relative flex items-end justify-center pb-8 overflow-hidden group">
      <img 
        src="https://lh3.googleusercontent.com/aida-public/AB6AXuASJLsfC3nGYnh6S4UgdPJEPh5mYPFjn8ZWBSu3xaPb0wAZhQKSciQFS6qVvzf6D8xQCP2EhsoIhDmmUATqlazpzAwgfGdHDiKEZgvA3rwbm3GQ3SoJTiS8mXhF4s8dpdQ629r3jDzErUSRnPrVeKjKdenrd1VE3hwTGM833WMAAALyPs4lx--SiVhGrgqZK4G5PvG_AHT6ltI9ZSIiiXUtDZTEtEggB5ae2zltR9OZgRxCuOvRrtM0T6AiXTIKJWSKnHI6n1dIYw" 
        class="absolute inset-0 w-full h-full object-cover filter brightness-[0.5] contrast-[1.1] group-hover:scale-105 transition-transform duration-[10s]" 
      />
      <div class="absolute inset-0 bg-[radial-gradient(circle_at_center,_transparent_0%,_#fbf9f4_95%)] opacity-80"></div>
      <div class="absolute inset-0 bg-gradient-to-t from-surface-container-low via-transparent to-transparent"></div>
      <div class="absolute inset-0 bg-secondary/10 mix-blend-overlay"></div>
      
      <div class="relative text-center space-y-2 anim-fade-in">
        <span class="font-label text-[10px] uppercase tracking-[0.4em] text-primary/60">Échanges Immédiats</span>
        <h2 class="font-headline text-5xl text-on-surface italic tracking-tight">La Salle de Bal</h2>
        <div class="flex items-center justify-center gap-2 text-primary">
          <span class="relative flex h-2 w-2">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
            <span class="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
          </span>
          <span class="font-label text-[9px] uppercase tracking-widest opacity-80">{{ userStore.onlineCount }} {{ userStore.onlineCount > 1 ? 'Courtisans sont présents' : 'Courtisan est présent' }}</span>
        </div>
      </div>
    </header>

    <!-- Chat Stream -->
    <main class="max-w-2xl mx-auto px-6 py-12 space-y-10">
      <p v-if="loading" class="text-center font-label text-[10px] uppercase tracking-widest text-primary/60">Les musiciens accordent leurs violons...</p>
      <p v-else-if="!messages.length" class="text-center font-body italic text-stone-500">Le bal n'a pas encore commencé. Ouvrez la danse.</p>
      <div v-for="msg in messages" :key="msg.id" class="flex gap-4 items-start anim-fade-in-up">
        <div class="relative flex-shrink-0 group cursor-pointer">
          <CameoAvatar :src="msg.avatar" size="sm" :class="{ 'ring-2 ring-primary ring-offset-2': msg.own }" />
          <div v-if="msg.own" class="absolute -top-1 -right-1 bg-primary p-0.5 rounded-full shadow-lg">
            <span class="material-symbols-outlined text-[8px] text-white" style="font-variation-settings: 'FILL' 1">grade</span>
          </div>
        </div>
        
        <div class="flex-1 space-y-1">
          <div class="flex items-center gap-2">
            <span class="font-headline italic text-sm font-bold text-on-surface hover:text-primary transition-colors cursor-pointer">
              {{ msg.author }}
            </span>
            <span class="font-label text-[8px] uppercase tracking-widest text-primary/70">{{ msg.role }}</span>
            <span class="font-label text-[8px] uppercase tracking-widest opacity-40">{{ msg.time }}</span>
          </div>
          <div 
            class="bg-white/80 backdrop-blur-sm p-4 rounded-xl border border-primary/5 shadow-sm relative vellum-texture group"
            :class="{ 'bg-primary-container/10 border-primary/20': msg.own }"
          >
            <p class="font-body text-base text-stone-800 leading-relaxed">
              {{ msg.text }}
            </p>
            <!-- Whisper Action for nobles -->
            <NuxtLink v-if="!msg.own" :to="`/messages/${msg.authorId}`" class="absolute -bottom-2 -right-2 bg-white shadow-md border border-primary/10 px-2 py-0.5 rounded-full flex items-center gap-1 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-visible:opacity-100">
              <span class="material-symbols-outlined text-[10px] text-primary">record_voice_over</span>
              <span class="font-label text-[8px] uppercase tracking-tighter">Chuchoter</span>
            </NuxtLink>
          </div>
        </div>
      </div>
    </main>

    <!-- Sticky Composition Bar -->
    <div class="fixed bottom-24 left-0 right-0 md:left-72 px-6 flex justify-center z-30 pointer-events-none">
      <div class="w-full max-w-2xl pointer-events-auto">
        <div class="bg-white/90 backdrop-blur-md p-3 rounded-full shadow-2xl border border-primary/10 flex items-center gap-4">
          <div class="w-10 h-10 rounded-full bg-primary/5 flex items-center justify-center text-primary">
            <span class="material-symbols-outlined">sentiment_very_satisfied</span>
          </div>
          <input 
            v-model="draft"
            type="text" 
            maxlength="500"
            placeholder="Chuchotez votre pensée à la Salle de Bal..."
            class="flex-1 min-w-0 bg-transparent border-none focus:ring-0 font-body text-lg italic"
            @keydown.enter.prevent="submit"
          />
          <button :disabled="!draft.trim() || sending" aria-label="Envoyer" @click="submit" class="disabled:opacity-40 bg-primary text-white w-10 h-10 rounded-full flex items-center justify-center active:scale-90 transition-transform shadow-lg">
            <span class="material-symbols-outlined text-sm">send</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useUserStore } from '~/stores/user'

const userStore = useUserStore()
const toast = useToast()
const { messages, loading, send } = useRoomChat('salle-de-bal')

const draft = ref('')
const sending = ref(false)

const submit = async () => {
  if (!draft.value.trim() || sending.value) return
  sending.value = true
  try {
    await send(draft.value)
    draft.value = ''
  } catch (e) {
    toast.error(courtError(e))
  } finally {
    sending.value = false
  }
}

// Suit la conversation : défile vers le dernier message
watch(() => messages.value.length, async () => {
  await nextTick()
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
})

definePageMeta({
  layout: 'default',
  middleware: 'auth'
})
</script>

<style scoped>
.salle-de-bal {
  /* Offset for potential sidebar in layout */
}
</style>
