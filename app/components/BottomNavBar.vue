<template>
  <nav class="fixed bottom-0 left-0 w-full z-50 flex justify-around items-center px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] bg-[#fbf9f4]/90 dark:bg-stone-950/90 backdrop-blur-md border-t-2 border-primary/20 shadow-[0_-8px_30px_rgba(0,0,0,0.05)] rounded-t-[2rem]">
    <!-- Decorative Gold Thread -->
    <div class="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-[1px] bg-primary"></div>

    <NuxtLink v-for="item in navItems" :key="item.path" :to="item.path" class="relative group">
      <div 
        class="flex flex-col items-center justify-center p-3 transition-all duration-300"
        :class="[route.path === item.path ? 'text-primary' : 'text-stone-400 dark:text-stone-600']"
      >
        <div 
          v-if="route.path === item.path"
          class="absolute inset-0 bg-primary/10 rounded-full scale-110 active:duration-75 ring-1 ring-primary/30"
        ></div>
        
        <span v-if="item.path === '/messages' && lettersStore.unreadTotal" class="absolute top-2 right-3 min-w-4 h-4 px-1 rounded-full bg-tertiary text-white text-[9px] font-bold flex items-center justify-center" :aria-label="`${lettersStore.unreadTotal} plis non lus`">{{ lettersStore.unreadTotal }}</span>
        <span class="material-symbols-outlined" :style="route.path === item.path ? 'font-variation-settings: \'FILL\' 1' : ''">
          {{ item.icon }}
        </span>
        <span class="font-label text-[10px] uppercase tracking-wider mt-1 whitespace-nowrap">{{ item.label }}</span>
      </div>
    </NuxtLink>
  </nav>
</template>

<script setup>
import { useLettersStore } from '~/stores/letters'

const route = useRoute()
const lettersStore = useLettersStore()

const navItems = [
  { label: 'Hall', path: '/hall', icon: 'fort' },
  { label: 'Sceaux', path: '/messages', icon: 'history_edu' },
  { label: 'Bal', path: '/salle-de-bal', icon: 'theater_comedy' },
  { label: 'Gazette', path: '/gazette', icon: 'newspaper' },
  { label: 'Moi', path: '/profile', icon: 'gavel' }
]
</script>
