<template>
  <div class="pb-32 px-6">
    <div class="mb-8 flex justify-between items-end">
      <div>
        <h2 class="font-headline text-2xl italic text-on-surface">Plis Scellés</h2>
        <p class="font-label text-[10px] tracking-widest text-primary uppercase">Correspondances Privées</p>
      </div>
      <span class="material-symbols-outlined text-primary">mark_as_unread</span>
    </div>

    <div class="space-y-6 max-w-2xl mx-auto">
      <div v-if="lettersStore.loaded && !lettersStore.conversations.length" class="text-center py-16 space-y-4">
        <span class="material-symbols-outlined text-6xl text-primary/30">mail</span>
        <p class="font-body italic text-stone-500">Aucun pli dans votre écritoire. Scellez le premier.</p>
      </div>
      <NuxtLink 
        v-for="letter in lettersStore.conversations" 
        :key="letter.id" 
        :to="`/messages/${letter.id}`"
        class="block relative group cursor-pointer anim-fade-in-up"
      >
        <div 
          class="parchment-texture p-6 rounded-sm border border-primary/10 letter-float transition-all group-hover:-translate-y-1 group-hover:shadow-xl"
          :class="[letter.unread ? 'border-l-4 border-l-tertiary' : '']"
        >
          <div class="flex gap-4 items-center">
            <CameoAvatar :src="letter.avatar" size="md" class="flex-shrink-0" />
            <div class="flex-1 min-w-0">
              <div class="flex justify-between items-start mb-2">
                <h3 class="font-headline font-bold text-lg text-stone-800">{{ letter.from }}</h3>
                <span class="text-[10px] font-label text-stone-400 uppercase tracking-widest">{{ letter.time }}</span>
              </div>
              <p class="font-cursive text-xl text-stone-600 line-clamp-1">
                {{ letter.snippet }}
              </p>
            </div>
            <div v-if="letter.unread" :aria-label="`${letter.unread} pli(s) non lu(s)`" class="w-2.5 h-2.5 rounded-full bg-tertiary shadow-[0_0_8px_rgba(181,36,36,0.4)]"></div>
          </div>
        </div>
      </NuxtLink>
    </div>

    <!-- New Message FAB -->
    <button aria-label="Écrire un nouveau pli" @click="openPicker" class="fixed bottom-28 md:bottom-10 right-6 z-50 w-16 h-16 bg-primary text-white rounded-full flex items-center justify-center shadow-2xl active:scale-90 transition-transform">
      <span class="material-symbols-outlined text-3xl">edit_note</span>
    </button>

    <!-- Choix du destinataire -->
    <div v-if="pickerOpen" class="fixed inset-0 z-[90] bg-black/60 flex items-end md:items-center justify-center p-4" @click.self="pickerOpen = false">
      <div class="w-full max-w-md bg-[#fdfcf8] parchment-texture rounded-sm shadow-2xl p-6 space-y-4 max-h-[80vh] flex flex-col">
        <div class="flex justify-between items-center">
          <h3 class="font-headline italic text-2xl text-stone-800">À qui écrire ?</h3>
          <button aria-label="Fermer" class="text-stone-400" @click="pickerOpen = false"><span class="material-symbols-outlined">close</span></button>
        </div>
        <input v-model="query" type="search" placeholder="Rechercher un noble..." class="w-full border border-primary/20 rounded-full px-4 py-2 font-body italic bg-white/70" />
        <div class="overflow-y-auto space-y-2 flex-1">
          <p v-if="!candidates.length" class="font-body italic text-sm text-stone-500 text-center py-6">Nul noble ne répond à ce nom.</p>
          <NuxtLink v-for="n in candidates" :key="n.id" :to="`/messages/${n.id}`" class="flex items-center gap-3 p-2 rounded hover:bg-primary/5">
            <CameoAvatar :src="n.avatar" size="sm" />
            <span class="font-headline italic text-stone-800">{{ n.name }}</span>
          </NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useLettersStore } from '~/stores/letters'

definePageMeta({
  middleware: 'auth'
})

const lettersStore = useLettersStore()

const pickerOpen = ref(false)
const query = ref('')
const candidates = ref([])

const search = async () => { candidates.value = await lettersStore.searchNobles(query.value) }
const openPicker = async () => { pickerOpen.value = true; await search() }

let timer
watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(search, 250)
})
</script>
