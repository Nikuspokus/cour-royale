import { defineStore } from 'pinia'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { useUserStore } from './user'

// Pli tel que stocké dans la table `letters`
type LetterRow = {
  id: string
  sender_id: string
  recipient_id: string
  content: string
  created_at: string
  read_at: string | null
}

type NobleCard = { id: string; name: string; avatar: string; influence?: number }

/**
 * Plis Scellés : correspondance privée 1:1.
 * La RLS ne renvoie que les plis dont on est expéditeur ou destinataire,
 * y compris dans le flux temps réel.
 */
export const useLettersStore = defineStore('letters', () => {
  const supabase = useSupabaseClient()
  const userStore = useUserStore()

  const rows = ref<LetterRow[]>([])
  const nobles = ref<Record<string, NobleCard>>({})
  const loaded = ref(false)
  let channel: RealtimeChannel | null = null

  const me = computed(() => userStore.userId)
  const correspondentOf = (l: LetterRow) => (l.sender_id === me.value ? l.recipient_id : l.sender_id)

  // Charge les fiches (nom, avatar) des correspondants inconnus
  async function ensureNobles(ids: string[]) {
    const missing = [...new Set(ids)].filter(id => id && !nobles.value[id])
    if (!missing.length) return
    const { data } = await supabase.from('nobles').select('id, name, avatar, influence').in('id', missing)
    const next = { ...nobles.value }
    for (const n of data ?? []) next[n.id] = { ...n, avatar: asset(n.avatar) }
    nobles.value = next
  }

  function upsert(row: LetterRow) {
    const idx = rows.value.findIndex(r => r.id === row.id)
    if (idx === -1) rows.value = [row, ...rows.value]
    else rows.value = rows.value.map(r => (r.id === row.id ? row : r))
  }

  async function load() {
    const { data } = await supabase
      .from('letters')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(300)
    rows.value = data ?? []
    await ensureNobles(rows.value.map(correspondentOf))
    loaded.value = true
  }

  function subscribe(uid: string) {
    channel = supabase
      .channel(`letters-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'letters' }, async ({ new: row }) => {
        upsert(row as LetterRow)
        await ensureNobles([correspondentOf(row as LetterRow)])
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'letters' }, ({ new: row }) => {
        upsert(row as LetterRow)
      })
      .subscribe()
  }

  async function reset() {
    if (channel) await supabase.removeChannel(channel)
    channel = null
    rows.value = []
    loaded.value = false
  }

  watch(me, async (uid, previous) => {
    if (uid === previous) return
    await reset()
    if (!uid) return
    await load()
    subscribe(uid)
  }, { immediate: true })

  // Une ligne par correspondant, la plus récente en premier
  const conversations = computed(() => {
    const byNoble = new Map<string, { last: LetterRow; unread: number }>()
    for (const l of rows.value) {
      const other = correspondentOf(l)
      const entry = byNoble.get(other) ?? { last: l, unread: 0 }
      if (new Date(l.created_at) > new Date(entry.last.created_at)) entry.last = l
      if (l.recipient_id === me.value && !l.read_at) entry.unread++
      byNoble.set(other, entry)
    }
    return [...byNoble.entries()]
      .sort((a, b) => b[1].last.created_at.localeCompare(a[1].last.created_at))
      .map(([id, { last, unread }]) => ({
        id,
        from: nobles.value[id]?.name ?? 'Correspondant inconnu',
        avatar: nobles.value[id]?.avatar ?? asset('/assets/noble-avatar-default.png'),
        snippet: last.content,
        time: timeAgo(last.created_at),
        unread
      }))
  })

  const unreadTotal = computed(() =>
    rows.value.filter(l => l.recipient_id === me.value && !l.read_at).length
  )

  function thread(correspondentId: string) {
    return rows.value
      .filter(l => correspondentOf(l) === correspondentId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map(l => ({
        id: l.id,
        sent: l.sender_id === me.value,
        text: l.content,
        time: new Date(l.created_at).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
      }))
  }

  async function send(recipientId: string, content: string) {
    const text = content.trim()
    if (!text) return
    const { data, error } = await supabase
      .from('letters')
      .insert({ recipient_id: recipientId, content: text })
      .select()
      .single()
    if (error) throw error
    upsert(data as LetterRow)
  }

  async function markRead(correspondentId: string) {
    const hasUnread = rows.value.some(l => l.sender_id === correspondentId && l.recipient_id === me.value && !l.read_at)
    if (!hasUnread) return
    await supabase.rpc('mark_letters_read', { p_correspondent: correspondentId })
    const now = new Date().toISOString()
    rows.value = rows.value.map(l =>
      l.sender_id === correspondentId && l.recipient_id === me.value && !l.read_at ? { ...l, read_at: now } : l
    )
  }

  // Annuaire pour écrire un nouveau pli
  async function searchNobles(query: string) {
    let req = supabase
      .from('nobles')
      .select('id, name, avatar, influence')
      .neq('id', me.value!)
      .order('influence', { ascending: false })
      .limit(30)
    if (query.trim()) req = req.ilike('name', `%${query.trim()}%`)
    const { data } = await req
    return (data ?? []).map((n: any) => ({ ...n, avatar: asset(n.avatar) })) as NobleCard[]
  }

  async function getNoble(id: string) {
    await ensureNobles([id])
    return nobles.value[id] ?? null
  }

  return { loaded, conversations, unreadTotal, thread, send, markRead, searchNobles, getNoble, nobles }
})
