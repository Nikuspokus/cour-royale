<template>
  <div class="mt-4 pt-4 border-t border-primary/10 space-y-4">
    <p v-if="loading" class="font-label text-[10px] uppercase tracking-widest text-stone-400">Le héraut rassemble les réponses...</p>
    <p v-else-if="!comments.length" class="font-body italic text-sm text-stone-400">Nul n'a encore osé répondre.</p>

    <div v-for="c in comments" :key="c.id" class="flex gap-3 items-start">
      <CameoAvatar :src="c.avatar" size="sm" class="flex-shrink-0 scale-75 origin-top-left" />
      <div class="flex-1 min-w-0">
        <div class="flex items-baseline gap-2">
          <span class="font-headline italic text-sm font-bold text-stone-700">{{ c.author }}</span>
          <span class="font-label text-[8px] uppercase tracking-widest text-stone-400">{{ c.time }}</span>
        </div>
        <p class="font-body text-sm text-stone-600 leading-relaxed break-words">{{ c.text }}</p>
      </div>
    </div>

    <form class="flex items-center gap-2" @submit.prevent="submit">
      <input
        v-model="draft"
        maxlength="500"
        type="text"
        placeholder="Répondre avec esprit..."
        class="flex-1 bg-white/60 border border-primary/10 rounded-full px-4 py-2 font-body italic text-sm focus:ring-1 focus:ring-primary/30 focus:border-primary/30"
      />
      <button
        type="submit"
        :disabled="!draft.trim() || sending"
        class="w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center disabled:opacity-40 active:scale-90 transition-transform"
        aria-label="Envoyer la réponse"
      >
        <span class="material-symbols-outlined text-sm">send</span>
      </button>
    </form>
  </div>
</template>

<script setup lang="ts">
import type { RealtimeChannel } from '@supabase/supabase-js'

const props = defineProps<{ postId: string }>()

const supabase = useSupabaseClient()
const toast = useToast()

const comments = ref<any[]>([])
const loading = ref(true)
const draft = ref('')
const sending = ref(false)
let channel: RealtimeChannel | null = null

const toComment = (r: any) => ({
  id: r.id,
  author: r.author_name,
  avatar: asset(r.author_avatar),
  text: r.content,
  time: timeAgo(r.created_at)
})

function push(row: any) {
  if (!comments.value.some(c => c.id === row.id)) comments.value = [...comments.value, toComment(row)]
}

onMounted(async () => {
  const { data } = await supabase
    .from('comments')
    .select('*')
    .eq('post_id', props.postId)
    .order('created_at', { ascending: true })
    .limit(100)
  comments.value = (data ?? []).map(toComment)
  loading.value = false

  channel = supabase
    .channel(`comments-${props.postId}`)
    .on('postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'comments', filter: `post_id=eq.${props.postId}` },
      ({ new: row }) => push(row))
    .subscribe()
})

onBeforeUnmount(() => {
  if (channel) supabase.removeChannel(channel)
})

async function submit() {
  if (!draft.value.trim() || sending.value) return
  sending.value = true
  try {
    const { data, error } = await supabase
      .from('comments')
      .insert({ post_id: props.postId, content: draft.value.trim() })
      .select()
      .single()
    if (error) throw error
    push(data)
    draft.value = ''
  } catch (e) {
    toast.error(courtError(e))
  } finally {
    sending.value = false
  }
}
</script>
