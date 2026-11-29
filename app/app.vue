<template>
  <div class="min-h-screen relative selection:bg-primary-container selection:text-on-background">
    <!-- Grain argentique global (préférence « effet grain » du profil) -->
    <div v-if="userStore.user.preferences.grainEffect" class="fixed inset-0 grain-overlay opacity-[0.04] z-[100] pointer-events-none"></div>

    <ToastHost />
    <NuxtPwaManifest />
    
    <VelvetCurtain ref="curtain" />
    
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>

<script setup>
import { useUserStore } from '~/stores/user'

const userStore = useUserStore()
const curtain = ref(null)
const router = useRouter()

// Global navigation guard for immersive transitions
router.beforeEach(async (to, from) => {
  if (to.path !== from.path) {
    if (curtain.value && curtain.value.triggerTransition) {
      await curtain.value.triggerTransition()
    }
  }
  return true
})
</script>

<style>
@import "~/assets/css/main.css";

/* Only basic noise, no native page transition to let the curtains work */
.page-enter-active, .page-leave-active {
  transition: none;
}
</style>
