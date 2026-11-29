<template>
  <Transition name="vermeil-toast">
    <div
      v-if="visible"
      class="fixed top-4 right-4 z-[100] max-w-xs cursor-pointer"
      @click="goToArticle"
    >
      <div class="bg-stone-900 text-white rounded-sm shadow-2xl border border-primary/30 p-4 flex gap-3 items-start">
        <img :src="asset('/assets/lady-vermeil-cameo.png')" class="w-10 h-10 rounded-full object-cover border border-primary/40 shrink-0" />
        <div class="space-y-1 min-w-0">
          <p class="font-label text-[10px] uppercase tracking-widest text-primary">Lady Vermeil a publié</p>
          <p class="font-headline text-sm italic leading-snug truncate-2-lines">{{ latestTitle }}</p>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { useCourtStore } from '~/stores/court'

const courtStore = useCourtStore()
const router = useRouter()

const STORAGE_KEY = 'vermeil_last_seen_article'
const visible = ref(false)
const latestTitle = ref('')
const latestId = ref(null)
let hideTimeout = null

const latestArticle = computed(() => {
  if (!courtStore.articles || courtStore.articles.length === 0) return null
  return [...courtStore.articles].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0]
})

watch(latestArticle, (article) => {
  if (!article) return

  let lastSeen = null
  try { lastSeen = localStorage.getItem(STORAGE_KEY) } catch {}

  // First load: baseline silently, don't notify for pre-existing history
  if (lastSeen === null) {
    try { localStorage.setItem(STORAGE_KEY, article.id) } catch {}
    return
  }

  if (article.id !== lastSeen) {
    try { localStorage.setItem(STORAGE_KEY, article.id) } catch {}
    latestTitle.value = article.title
    latestId.value = article.id
    visible.value = true
    clearTimeout(hideTimeout)
    hideTimeout = setTimeout(() => { visible.value = false }, 8000)
  }
}, { immediate: true })

function goToArticle() {
  visible.value = false
  if (latestId.value) router.push(`/gazette/${latestId.value}`)
}
</script>

<style scoped>
.truncate-2-lines {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.vermeil-toast-enter-active,
.vermeil-toast-leave-active {
  transition: all 0.4s ease;
}
.vermeil-toast-enter-from,
.vermeil-toast-leave-to {
  opacity: 0;
  transform: translateY(-12px);
}
</style>
