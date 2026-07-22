<template>
  <slot v-if="!hasError" />
  <div v-else class="error-boundary-fallback">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
      <path d="M12 8v4M12 16h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    </svg>
    <p>{{ friendlyMessage }}</p>
    <button class="error-retry-btn" @click="retry">重试</button>
  </div>
</template>

<script setup lang="ts">
import { ref, onErrorCaptured } from 'vue'

defineProps<{
  friendlyMessage?: string
}>()

const hasError = ref(false)

onErrorCaptured(() => {
  hasError.value = true
  return false
})

function retry() {
  hasError.value = false
}
</script>

<style scoped>
.error-boundary-fallback {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 12px; padding: 32px; color: var(--accent-red);
}
.error-boundary-fallback p { font-size: 14px; text-align: center; }
.error-retry-btn {
  padding: 8px 20px; border: 1px solid var(--accent-red); border-radius: var(--radius-md);
  background: transparent; color: var(--accent-red); cursor: pointer; font-size: 13px;
}
.error-retry-btn:hover { background: rgba(255, 107, 120, 0.1); }
</style>
