import { defineStore } from 'pinia'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { useUserStore } from './user'

const relativeTime = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' })

function formatRelative(iso: string) {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000)
  const abs = Math.abs(seconds)
  if (abs < 60) return "À l'instant"
  if (abs < 3600) return relativeTime.format(Math.round(seconds / 60), 'minute')
  if (abs < 86400) return relativeTime.format(Math.round(seconds / 3600), 'hour')
  return relativeTime.format(Math.round(seconds / 86400), 'day')
}

// Lignes SQL -> objets attendus par les pages (mêmes noms qu'avant la migration)
function toPost(row: any) {
  return {
    id: row.id,
    authorId: row.author_id,
    author: row.author_name,
    avatar: asset(row.author_avatar),
    role: row.author_rank,
    authorRank: row.author_rank,
    content: row.content,
    likes: row.likes_count,
    comments: row.comments_count,
    timestamp: row.created_at,
    time: formatRelative(row.created_at)
  }
}

function toArticle(row: any) {
  return {
    id: row.id,
    title: row.title,
    excerpt: row.excerpt,
    content: row.content,
    teaser: row.teaser,
    author: row.author,
    authorAvatar: asset(row.author_avatar),
    image: asset(row.image),
    category: row.category,
    readTime: row.read_time,
    scandalLevel: row.scandal_level,
    targetNoble: row.target_noble,
    isAIGenerated: row.is_ai_generated,
    timestamp: row.created_at,
    time: new Date(row.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
  }
}

export const useCourtStore = defineStore('court', () => {
  const supabase = useSupabaseClient()
  const userStore = useUserStore()

  const posts = ref<ReturnType<typeof toPost>[]>([])
  const articles = ref<ReturnType<typeof toArticle>[]>([])
  const myLikes = ref(new Set<string>())

  const clubs = ref<{ id: string; name: string; description: string; icon: string; minLevel: number }[]>([])
  // Membres les plus influents (Hall : « Membres prééminents » et tendances)
  const notables = ref<{ id: string; name: string; avatar: string; influence: number; likesReceived: number; joinedAt: string }[]>([])

  let channel: RealtimeChannel | null = null

  async function load() {
    const [postsRes, articlesRes, likesRes, clubsRes, noblesRes] = await Promise.all([
      supabase.from('proclamations').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('articles').select('*').order('created_at', { ascending: false }).limit(30),
      supabase.from('likes').select('post_id').eq('user_id', userStore.userId!),
      supabase.from('clubs').select('*').order('min_level'),
      supabase.from('nobles').select('id, name, avatar, influence, likes_received, joined_at').order('influence', { ascending: false }).limit(12)
    ])
    clubs.value = (clubsRes.data ?? []).map((c: any) => ({
      id: c.id, name: c.name, description: c.description, icon: c.icon, minLevel: c.min_level
    }))
    notables.value = (noblesRes.data ?? []).map((n: any) => ({
      id: n.id, name: n.name, avatar: asset(n.avatar), influence: n.influence,
      likesReceived: n.likes_received, joinedAt: n.joined_at
    }))
    posts.value = (postsRes.data ?? []).map(toPost)
    articles.value = (articlesRes.data ?? []).map(toArticle)
    myLikes.value = new Set((likesRes.data ?? []).map((l: any) => l.post_id))
  }

  function subscribe() {
    channel = supabase
      .channel('court-feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'proclamations' }, ({ new: row }) => {
        if (posts.value.some(p => p.id === row.id)) return
        posts.value = [toPost(row), ...posts.value].slice(0, 50)
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'proclamations' }, ({ new: row }) => {
        posts.value = posts.value.map(p => (p.id === row.id ? toPost(row) : p))
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'articles' }, ({ new: row }) => {
        if (articles.value.some(a => a.id === row.id)) return
        articles.value = [toArticle(row), ...articles.value]
      })
      .subscribe()
  }

  async function reset() {
    if (channel) await supabase.removeChannel(channel)
    channel = null
    posts.value = []
    articles.value = []
    myLikes.value = new Set()
    clubs.value = []
    notables.value = []
  }

  // Les données ne sont lisibles qu'une fois connecté (RLS)
  watch(() => userStore.userId, async (id, previousId) => {
    if (id === previousId) return
    await reset()
    if (!id) return
    await load()
    subscribe()
  }, { immediate: true })

  // Like = une ligne dans `likes` ; le compteur et l'aura sont gérés par trigger SQL
  async function toggleLike(postId: string) {
    if (!userStore.userId) return
    const wasLiked = myLikes.value.has(postId)

    // Mise à jour optimiste, annulée en cas d'erreur
    const next = new Set(myLikes.value)
    wasLiked ? next.delete(postId) : next.add(postId)
    myLikes.value = next

    const { error } = wasLiked
      ? await supabase.from('likes').delete().eq('post_id', postId).eq('user_id', userStore.userId)
      : await supabase.from('likes').insert({ post_id: postId })

    if (error && error.code !== '23505') {
      const rollback = new Set(myLikes.value)
      wasLiked ? rollback.add(postId) : rollback.delete(postId)
      myLikes.value = rollback
      console.error('[Store] Faveur refusée :', error.message)
    }
  }

  function isLiked(postId: string) {
    return myLikes.value.has(postId)
  }

  // Seul le contenu est envoyé : auteur, rang, influence… sont posés par la base
  async function addPost(content: string) {
    if (!userStore.userId) return

    const { data, error } = await supabase
      .from('proclamations')
      .insert({ content })
      .select()
      .single()

    if (error) {
      if (error.message.includes('trop_rapide')) throw new Error('trop_rapide')
      throw error
    }
    if (data && !posts.value.some(p => p.id === data.id)) {
      posts.value = [toPost(data), ...posts.value].slice(0, 50)
    }

    // Lady Vermeil décide côté serveur si elle prend la plume (cooldown + volume)
    invokeVermeil('auto').catch(err => console.error('[Store] Lady Vermeil a eu un empêchement :', err))
  }

  async function invokeVermeil(mode: 'auto' | 'manual') {
    const { data, error } = await supabase.functions.invoke('vermeil-gossip', { body: { mode } })
    if (error) {
      // Le corps d'erreur porte le code métier (insuffisance_de_potins, plume_encore_humide…)
      const body = await (error as any).context?.json?.().catch(() => null)
      throw new Error(body?.error ?? 'vermeil_indisposee')
    }
    if (data?.id && !articles.value.some(a => a.id === data.id)) {
      articles.value = [toArticle(data), ...articles.value]
    }
    return data
  }

  // Bouton « générer maintenant » de la Gazette
  function triggerLadyVermeil() {
    return invokeVermeil('manual')
  }

  function getArticle(id: string) {
    return articles.value.find(a => a.id === id)
  }

  // Pouls de la Cour calculé depuis les vraies fiches
  const trends = computed(() => {
    const list: { id: string; label: string; headline: string; up: boolean }[] = []
    const [first] = notables.value
    if (first) list.push({ id: 'influence', label: 'Influence', headline: `Ascension de ${first.name}`, up: true })
    const favourite = [...notables.value].sort((a, b) => b.likesReceived - a.likesReceived)[0]
    if (favourite && favourite.likesReceived > 0) {
      list.push({ id: 'faveur', label: 'Faveur de la Cour', headline: `${favourite.name} collectionne les faveurs`, up: true })
    }
    const newest = [...notables.value].sort((a, b) => b.joinedAt.localeCompare(a.joinedAt))[0]
    if (newest) list.push({ id: 'arrivee', label: 'Nouvelle arrivée', headline: `${newest.name} fait son entrée`, up: true })
    return list
  })

  function getClub(id: string) {
    return clubs.value.find(c => c.id === id)
  }

  return {
    posts,
    articles,
    clubs,
    notables,
    trends,
    toggleLike,
    isLiked,
    addPost,
    getArticle,
    getClub,
    triggerLadyVermeil
  }
})
