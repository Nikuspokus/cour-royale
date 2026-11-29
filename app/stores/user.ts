import { defineStore } from 'pinia'
import { computed, watch, ref } from 'vue'
import type { RealtimeChannel } from '@supabase/supabase-js'
import mockData from '~/data/mock_data.json'

// Fiche noble telle que renvoyée par la table `nobles`
type NobleRow = {
  id: string
  name: string
  avatar: string
  reputation: number
  influence: number
  posts_count: number
  likes_given: number
  likes_received: number
  logons: number
  unlocked_achievements: string[]
  preferences: Record<string, any>
}

type OnlineNoble = { id: string; name: string; avatar: string }

const DEFAULT_AVATAR = '/assets/noble-avatar-default.png'

export const useUserStore = defineStore('user', () => {
  const supabase = useSupabaseClient()
  // v2 du module : ce sont les « claims » du JWT, l'identifiant est dans `sub`
  const authClaims = useSupabaseUser()
  const authUser = computed(() => authClaims.value)
  const userId = computed<string | null>(() => (authClaims.value as any)?.sub ?? null)

  const profile = ref<NobleRow | null>(null)

  // Données affichées (fiche Supabase + valeurs par défaut pour l'invité)
  const user = computed(() => {
    const p = profile.value
    return {
      name: p?.name ?? 'Noble de Versailles',
      avatar: asset(p?.avatar ?? DEFAULT_AVATAR),
      reputation: p?.reputation ?? 0,
      influence: p?.influence ?? 0,
      stats: {
        postsCount: p?.posts_count ?? 0,
        likesGiven: p?.likes_given ?? 0,
        likesReceived: p?.likes_received ?? 0,
        logons: p?.logons ?? 0
      },
      unlockedAchievements: p?.unlocked_achievements ?? [],
      preferences: { grainEffect: true, notifications: true, ...(p?.preferences ?? {}) }
    }
  })

  // --- Rangs : table `noble_ranks` (repli sur les données locales hors ligne) ---
  const ranks = ref<any[]>(mockData.nobleRanks as any[])
  supabase.from('noble_ranks').select('*').order('level').then(({ data }) => {
    if (data?.length) ranks.value = data
  })

  const currentRank = computed(() => {
    if (!ranks.value.length) return { title: 'Noble', level: 0, requirement: 0 }
    return ranks.value.reduce((best, rank) => (user.value.influence >= rank.requirement ? rank : best), ranks.value[0])
  })

  const nextRank = computed(() => {
    const idx = ranks.value.findIndex(r => r.level === currentRank.value.level)
    return ranks.value[idx + 1] || null
  })

  const progression = computed(() => {
    if (!nextRank.value) return 100
    const min = currentRank.value.requirement
    const range = nextRank.value.requirement - min
    return Math.min(Math.round(((user.value.influence - min) / range) * 100), 100)
  })

  // --- Présence (Supabase Realtime Presence, plus de heartbeat en base) ---
  const onlineNobles = ref<OnlineNoble[]>([])
  const onlineCount = computed(() => onlineNobles.value.length || 1)
  const activeAvatars = computed(() => onlineNobles.value.slice(0, 3).map(n => n.avatar))

  let profileChannel: RealtimeChannel | null = null
  let presenceChannel: RealtimeChannel | null = null

  async function fetchProfile(id: string) {
    const { data, error } = await supabase.from('nobles').select('*').eq('id', id).single()
    if (error) {
      console.error('[Store] Fiche noble introuvable :', error.message)
      return
    }
    profile.value = data as NobleRow
  }

  function subscribe(id: string) {
    // Mises à jour de MA fiche (influence, succès…) poussées par les triggers SQL
    profileChannel = supabase
      .channel(`noble-${id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'nobles', filter: `id=eq.${id}` },
        (payload) => { profile.value = payload.new as NobleRow }
      )
      .subscribe()

    presenceChannel = supabase.channel('court-presence', { config: { presence: { key: id } } })
    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel!.presenceState<OnlineNoble>()
        onlineNobles.value = Object.values(state).map(entries => entries[0]).filter(Boolean) as OnlineNoble[]
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') await trackPresence()
      })
  }

  async function trackPresence() {
    if (!presenceChannel || !userId.value) return
    await presenceChannel.track({ id: userId.value, name: user.value.name, avatar: user.value.avatar })
  }

  async function unsubscribe() {
    if (profileChannel) await supabase.removeChannel(profileChannel)
    if (presenceChannel) await supabase.removeChannel(presenceChannel)
    profileChannel = presenceChannel = null
    onlineNobles.value = []
  }

  // Connexion / déconnexion : on (dé)branche la fiche et les canaux temps réel
  watch(userId, async (id, previousId) => {
    if (id === previousId) return
    await unsubscribe()
    profile.value = null
    if (!id) return
    await fetchProfile(id)
    subscribe(id)
    // Compte la connexion (limité à 1/heure côté SQL) et débloque « Habitué du Palais »
    supabase.rpc('record_logon').then(({ error }) => error && console.error(error.message))
  }, { immediate: true })

  // Le nom/avatar affichés aux autres suivent les changements de fiche
  watch(() => [user.value.name, user.value.avatar], () => { trackPresence() })

  // --- Actions ---
  async function login(redirect = '/hall') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        // baseURL : '/' en local, '/cour-royale/' sur GitHub Pages
        redirectTo: `${window.location.origin}${useRuntimeConfig().app.baseURL}confirm?redirect=${encodeURIComponent(redirect)}`
      }
    })
    if (error) console.error('Échec de la connexion royale :', error.message)
  }

  async function logout() {
    await unsubscribe()
    await supabase.auth.signOut()
    profile.value = null
    navigateTo('/')
  }

  // Seuls name, avatar et preferences sont modifiables (droits par colonne en SQL)
  async function updateProfile(updates: Partial<Pick<NobleRow, 'name' | 'avatar' | 'preferences'>>) {
    if (!userId.value) throw new Error('NO_PROFILE')

    const { data, error } = await supabase
      .from('nobles')
      .update(updates)
      .eq('id', userId.value)
      .select()
      .single()

    if (error) {
      if (error.code === '23505') throw new Error('NAME_TAKEN')     // contrainte unique
      if (error.code === '23514') throw new Error('INVALID_VALUE')  // contrainte check
      if (error.code === '42501') throw new Error('PERMISSION_DENIED')
      throw error
    }
    profile.value = data as NobleRow
  }

  async function savePreferences() {
    if (!userId.value) return
    await updateProfile({ preferences: { ...user.value.preferences } })
  }

  async function visitBoudoir() {
    if (!userId.value || user.value.unlockedAchievements.includes('discret_courtisan')) return
    await supabase.rpc('visit_boudoir')
  }

  return {
    user,
    ranks,
    authUser,
    userId,
    currentRank,
    nextRank,
    progression,
    onlineCount,
    activeAvatars,
    login,
    logout,
    updateProfile,
    savePreferences,
    visitBoudoir
  }
})
