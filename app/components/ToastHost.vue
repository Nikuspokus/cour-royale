<template>
  <div class="fixed top-4 inset-x-0 z-[200] flex flex-col items-center gap-2 px-4 pointer-events-none" aria-live="polite">
    <TransitionGroup name="toast">
      <button
        v-for="t in toasts"
        :key="t.id"
        type="button"
        class="pointer-events-auto max-w-md w-full flex items-start gap-3 px-5 py-4 rounded-sm shadow-2xl border text-left parchment-texture"
        :class="{
          'bg-[#fdfcf8] border-primary/30 text-stone-800': t.tone === 'info',
          'bg-[#f3f8f1] border-green-700/30 text-stone-800': t.tone === 'success',
          'bg-[#fbf1f0] border-tertiary/40 text-stone-800': t.tone === 'error'
        }"
        @click="dismiss(t.id)"
      >
        <span class="material-symbols-outlined text-xl" :class="{
          'text-primary': t.tone === 'info',
          'text-green-700': t.tone === 'success',
          'text-tertiary': t.tone === 'error'
        }">{{ t.tone === 'error' ? 'gpp_maybe' : t.tone === 'success' ? 'verified' : 'history_edu' }}</span>
        <span class="font-body italic text-base leading-snug">{{ t.message }}</span>
      </button>
    </TransitionGroup>
  </div>
</template>

<script setup>
const { toasts, dismiss } = useToast()
</script>

<style scoped>
.toast-enter-active, .toast-leave-active { transition: all 0.3s ease; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(-12px); }
</style>
