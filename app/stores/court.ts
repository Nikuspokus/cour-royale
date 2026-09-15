import { defineStore } from 'pinia'
import { useFirestore, useCollection } from 'vuefire'
import { collection, doc, addDoc, updateDoc, arrayUnion, arrayRemove, query, orderBy, limit, runTransaction } from 'firebase/firestore'
import { useUserStore } from './user'
import mockData from '~/data/mock_data.json'

export const useCourtStore = defineStore('court', () => {
  const db = useFirestore()
  const userStore = useUserStore()

  // DSS Automation: cooldown/counter live in Firestore (meta/dssState),
  // shared across every noble, so it doesn't reset on refresh or per-tab.
  const isDssProcessing = ref(false)
  const dssCooldownMs = 10 * 60 * 1000
  const dssStateRef = doc(db, 'meta', 'dssState')

  // Atomically checks + claims a trigger slot. bumpCounter counts this call
  // as a new message (auto-trigger path); requireVolume also needs >=2
  // messages banked (skipped for the manual "generate now" button).
  async function claimDssSlot(opts: { bumpCounter: boolean; requireVolume: boolean }) {
    const now = Date.now()
    return runTransaction(db, async (tx) => {
      const snap = await tx.get(dssStateRef)
      const data = snap.exists() ? snap.data() as any : {}
      const lastTrigger = data.lastTrigger || 0
      const count = (data.messagesSinceLastTrigger || 0) + (opts.bumpCounter ? 1 : 0)

      const timeOk = (now - lastTrigger) > dssCooldownMs
      const volumeOk = !opts.requireVolume || count >= 2

      if (timeOk && volumeOk) {
        tx.set(dssStateRef, { lastTrigger: now, messagesSinceLastTrigger: 0 }, { merge: true })
        return true
      }
      if (opts.bumpCounter) {
        tx.set(dssStateRef, { messagesSinceLastTrigger: count, lastTrigger }, { merge: true })
      }
      return false
    })
  }

  // Real-time collection for proclamations
  const postsQuery = query(collection(db, 'proclamations'), orderBy('timestamp', 'desc'), limit(50))
  const posts = useCollection(postsQuery)

  // Real-time collection for articles (Gazette)
  const articles = useCollection(collection(db, 'articles'))
  
  // Static/Mock clubs for now (could be migrated later)
  const clubs = ref([...mockData.clubs])

  async function toggleLike(postId: string) {
    if (!userStore.firebaseUser) return
    
    const postRef = doc(db, 'proclamations', postId)
    const userId = userStore.firebaseUser.uid
    const post = posts.value.find(p => p.id === postId)
    
    if (!post) return

    const isCurrentlyLiked = post.likedBy?.includes(userId)

    if (!isCurrentlyLiked) {
      await updateDoc(postRef, {
        likes: (post.likes || 0) + 1,
        likedBy: arrayUnion(userId)
      })
    } else {
      await updateDoc(postRef, {
        likes: Math.max(0, (post.likes || 1) - 1),
        likedBy: arrayRemove(userId)
      })
    }
  }

  function isLiked(postId: string) {
    const userId = userStore.firebaseUser?.uid
    if (!userId) return false
    const post = posts.value.find(p => p.id === postId)
    return post?.likedBy?.includes(userId) || false
  }

  async function addPost(newPost: any) {
    if (!userStore.firebaseUser) return
    
    await addDoc(collection(db, 'proclamations'), {
      ...newPost,
      authorId: userStore.firebaseUser.uid,
      authorAvatar: userStore.user.avatar,
      authorRank: userStore.currentRank.title,
      timestamp: new Date().toISOString(),
      likes: 0,
      comments: 0,
      likedBy: []
    })
    
    // Reward the noble for their proclamation
    await userStore.addInfluence(10)
    await userStore.incrementStat('postsCount', 1)

    // DSS LOGIC: bank this message, auto-trigger a chronicle if conditions are met
    if (isDssProcessing.value) return
    const shouldTrigger = await claimDssSlot({ bumpCounter: true, requireVolume: true })
    if (shouldTrigger) {
      isDssProcessing.value = true
      try {
        await generateChronicle()
      } catch (err) {
        console.error("[Store] Le Duc a eu un empêchement:", err)
      } finally {
        isDssProcessing.value = false
      }
    }
  }

  function getArticle(id: string) {
    return articles.value.find(a => a.id === id)
  }

  function getClub(id: string) {
    return clubs.value.find(c => c.id === id)
  }

  // Manual "generate now" button: same cooldown, no message-volume requirement.
  async function triggerLadyVermeil() {
    if (posts.value.length < 3) {
      throw new Error("insuffisance_de_potins")
    }

    const claimed = await claimDssSlot({ bumpCounter: false, requireVolume: false })
    if (!claimed) {
      throw new Error("plume_encore_humide")
    }

    return generateChronicle()
  }

  async function generateChronicle() {
    try {
      const response = await fetch('/api/vermeil/gossip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proclamations: posts.value.slice(0, 15).map(p => ({
            author: p.author || 'Un Noble',
            content: p.content,
            rank: p.authorRank || 'Inconnu'
          }))
        })
      })

      if (!response.ok) throw new Error('Échec API Vermeil')

      const gossip = await response.json()
      if (!gossip) return

      // Publish to Firestore articles collection under the Lady Vermeil brand
      await addDoc(collection(db, 'articles'), {
        id: `vermeil-${Date.now()}`,
        title: gossip.title,
        excerpt: gossip.content.substring(0, 150) + '...',
        content: gossip.content,
        teaser: gossip.teaser || null,
        author: 'Lady Vermeil',
        authorAvatar: '/assets/lady-vermeil-cameo.png',
        image: '/assets/gazette-lead.png', // Festive ball at Versailles
        category: 'Chronique de Lady Vermeil',
        readTime: '3 min',
        scandalLevel: gossip.scandalLevel,
        targetNoble: gossip.targetNoble || null,
        isAIGenerated: true,
        timestamp: new Date().toISOString()
      })

      return gossip
    } catch (err) {
      console.error("Le Duc est mécontent:", err)
      throw err
    }
  }

  return {
    posts,
    articles,
    clubs,
    toggleLike,
    isLiked,
    addPost,
    getArticle,
    getClub,
    triggerLadyVermeil
  }
})
