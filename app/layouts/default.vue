<template>
  <div class="relative min-h-screen bg-background overflow-x-clip">
    <VermeilToast v-if="userStore.authUser" />

    <!-- Desktop Navigation -->
    <DesktopSidebar v-if="showSidebar" class="hidden md:flex" />

    <div :class="[
      'transition-all duration-500 ease-in-out min-h-screen flex flex-col',
      showSidebar ? 'md:pl-72' : ''
    ]">
      <!-- Mobile/Tablet Header -->
      <TopAppBar :class="[showSidebar ? 'md:hidden' : '']" />
      
      <!-- La barre du haut est fixe : on réserve sa hauteur (6.5rem) là où elle est visible -->
      <main :class="['flex-1 flex flex-col', topOffset]">
        <slot />
      </main>

      <BottomNavBar v-if="showNav" class="md:hidden" />
    </div>
  </div>
</template>

<script setup>
import { useUserStore } from '~/stores/user'

const route = useRoute()
const userStore = useUserStore()

// Show sidebar on all pages except index and onboarding
const showSidebar = computed(() => !['index', 'onboarding-debutantes'].includes(route.name))

// Show bottom nav on mobile for main pages
const showNav = computed(() => !['index', 'onboarding-debutantes'].includes(route.name))

// Check if page should be full-viewport (like landing)
const isFullPage = computed(() => route.path === '/')

// TopAppBar visible sur mobile/tablette ; masquée dès md quand la sidebar est là
const topOffset = computed(() => {
  if (isFullPage.value) return ''
  return showSidebar.value ? 'pt-[6.5rem] md:pt-0' : 'pt-[6.5rem]'
})
</script>

