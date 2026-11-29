import type { RealtimeChannel } from '@supabase/supabase-js'
import { useUserStore } from '~/stores/user'

/**
 * Chat temps réel d'un salon : 'salle-de-bal' ou 'club:<id>'.
 * La RLS (can_access_room) décide qui lit et qui écrit.
 */
export function useRoomChat(room: MaybeRefOrGetter<string>) {
  const supabase = useSupabaseClient()
  const userStore = useUserStore()

  const messages = ref<any[]>([])
  const loading = ref(true)
  let channel: RealtimeChannel | null = null

  const toMessage = (r: any) => ({
    id: r.id,
    authorId: r.author_id,
    author: r.author_name,
    avatar: asset(r.author_avatar),
    role: r.author_rank,
    text: r.content,
    timestamp: r.created_at,
    time: timeAgo(r.created_at),
    own: r.author_id === userStore.userId
  })

  function push(row: any) {
    if (messages.value.some(m => m.id === row.id)) return
    messages.value = [...messages.value, toMessage(row)].slice(-100)
  }

  async function cleanup() {
    if (channel) await supabase.removeChannel(channel)
    channel = null
  }

  async function open(name: string) {
    loading.value = true
    const { data } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('room', name)
      .order('created_at', { ascending: false })
      .limit(50)
    messages.value = (data ?? []).reverse().map(toMessage)
    loading.value = false

    channel = supabase
      .channel(`room-${name}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `room=eq.${name}` },
        ({ new: row }) => push(row))
      .subscribe()
  }

  async function send(text: string) {
    const content = text.trim()
    if (!content) return
    const { data, error } = await supabase
      .from('chat_messages')
      .insert({ room: toValue(room), content })
      .select()
      .single()
    if (error) throw error
    push(data)
  }

  watch(() => [toValue(room), userStore.userId] as const, async ([name, uid]) => {
    await cleanup()
    messages.value = []
    if (name && uid) await open(name)
  }, { immediate: true })

  onScopeDispose(() => { cleanup() })

  return { messages, loading, send }
}
