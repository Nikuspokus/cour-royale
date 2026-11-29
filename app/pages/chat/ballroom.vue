<template>
  <div class="h-[calc(100vh-140px)] flex flex-col bg-[#1b1c19] text-white">
    <!-- Ballroom Header -->
    <div class="p-6 border-b border-primary/20 bg-black/40 backdrop-blur-md">
      <h2 class="font-headline text-2xl italic flex items-center gap-3">
        <span class="material-symbols-outlined text-primary-container">theater_comedy</span>
        La Salle de Bal
      </h2>
      <p class="text-xs font-label uppercase tracking-widest text-primary-container/60">Échanges Publics & Murmures</p>
    </div>

    <!-- Chat Messages -->
    <div ref="scroller" class="flex-1 overflow-y-auto p-6 space-y-6 royal-scroll-hide">
      <p v-if="!loading && !messages.length" class="text-center italic text-white/40">Aucun murmure pour l'instant.</p>
      <div v-for="msg in messages" :key="msg.id" :class="['flex gap-4', msg.own ? 'flex-row-reverse' : '']">
        <CameoAvatar :src="msg.avatar" size="sm" class="flex-shrink-0" />
        <div :class="['max-w-[70%] space-y-1', msg.own ? 'text-right' : '']">
          <p class="text-[10px] font-label uppercase tracking-tighter text-primary-container opacity-60">{{ msg.author }}</p>
          <div :class="[
            'p-4 rounded-2xl text-sm font-body leading-relaxed',
            msg.own ? 'bg-primary text-white rounded-tr-none' : 'bg-surface-container-highest text-on-background rounded-tl-none'
          ]">
            {{ msg.text }}
          </div>
          <p class="text-[9px] opacity-40 italic">{{ msg.time }}</p>
        </div>
      </div>
    </div>

    <!-- Input Area -->
    <div class="p-4 bg-black/20 border-t border-primary/10">
      <div class="flex items-center gap-3 bg-surface-container-low/10 rounded-full px-6 py-2 border border-primary/20">
        <input 
          v-model="draft"
          type="text" 
          maxlength="500"
          placeholder="Murmurer un secret..." 
          class="flex-1 min-w-0 bg-transparent border-none focus:ring-0 text-sm text-white placeholder-white/30"
          @keydown.enter.prevent="submit"
        />
        <button class="text-primary-container disabled:opacity-40" :disabled="!draft.trim()" aria-label="Envoyer" @click="submit">
          <span class="material-symbols-outlined">send</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({ middleware: 'auth' })

const toast = useToast()
const { messages, loading, send } = useRoomChat('salle-de-bal')
const draft = ref('')
const scroller = ref(null)

const submit = async () => {
  if (!draft.value.trim()) return
  try {
    await send(draft.value)
    draft.value = ''
  } catch (e) {
    toast.error(courtError(e))
  }
}

watch(() => messages.value.length, async () => {
  await nextTick()
  scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' })
})
</script>
