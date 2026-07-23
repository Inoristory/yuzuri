<template>
  <Transition name="app-dialog">
    <div
      v-if="active"
      class="app-dialog-backdrop"
      role="presentation"
      @click.self="cancel"
    >
      <section
        class="app-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-dialog-title"
        @keydown.esc="cancel"
      >
        <header class="app-dialog-header">
          <div class="app-dialog-mark" aria-hidden="true"></div>
          <h2 id="app-dialog-title">{{ active.title }}</h2>
          <button class="app-dialog-close" type="button" aria-label="&#x5173;&#x95ED;" @click="cancel">&times;</button>
        </header>

        <p class="app-dialog-message">{{ active.message }}</p>

        <input
          v-if="active.type === 'prompt'"
          ref="inputRef"
          v-model="inputValue"
          class="app-dialog-input"
          type="text"
          :placeholder="active.placeholder"
          @keydown.enter.prevent="accept"
        />

        <footer class="app-dialog-actions">
          <button
            v-if="active.type !== 'alert'"
            class="app-dialog-button secondary"
            type="button"
            @click="cancel"
          >
            &#x53D6;&#x6D88;
          </button>
          <button class="app-dialog-button primary" type="button" @click="accept">
            {{ active.type === 'alert' ? '&#x77E5;&#x9053;&#x4E86;' : '&#x786E;&#x5B9A;' }}
          </button>
        </footer>
      </section>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useDialogStore } from '../stores/dialog'

const dialog = useDialogStore()
const { active } = storeToRefs(dialog)
const inputRef = ref<HTMLInputElement | null>(null)
const inputValue = ref('')

watch(() => active.value?.id, async () => {
  inputValue.value = active.value?.defaultValue || ''
  if (active.value?.type === 'prompt') {
    await nextTick()
    inputRef.value?.focus()
    inputRef.value?.select()
  }
}, { immediate: true })

function accept() {
  const request = active.value
  if (!request) return
  dialog.resolve(request.type === 'prompt' ? inputValue.value : true)
}

function cancel() {
  const request = active.value
  if (!request) return
  dialog.resolve(request.type === 'prompt' ? null : request.type === 'alert')
}
</script>

<style scoped>
.app-dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 5000;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(3, 7, 11, 0.48);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
}

.app-dialog {
  width: min(430px, calc(100vw - 36px));
  padding: 18px;
  border: 1px solid color-mix(in srgb, var(--system-accent, #d8c27a) 38%, rgba(255, 255, 255, 0.16));
  border-radius: 14px;
  background: linear-gradient(145deg, rgba(22, 31, 37, 0.98), rgba(10, 16, 21, 0.98));
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.54), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  color: var(--text-primary);
}

.app-dialog-header { display: flex; align-items: center; gap: 10px; }
.app-dialog-mark { width: 8px; height: 8px; flex: 0 0 auto; border-radius: 50%; background: var(--accent-green); box-shadow: 0 0 12px var(--accent-green); }
.app-dialog-header h2 { flex: 1; margin: 0; font-size: 15px; letter-spacing: 0.04em; }
.app-dialog-close { width: 28px; height: 28px; border: 0; border-radius: 8px; background: transparent; color: var(--text-tertiary); cursor: pointer; font-size: 20px; line-height: 1; }
.app-dialog-close:hover { background: rgba(255, 255, 255, 0.08); color: var(--text-primary); }
.app-dialog-message { margin: 18px 0; color: var(--text-secondary); font-size: 13px; line-height: 1.65; white-space: pre-line; }
.app-dialog-input { width: 100%; min-height: 38px; box-sizing: border-box; margin: -4px 0 18px; padding: 0 12px; border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 8px; outline: 0; background: rgba(255, 255, 255, 0.06); color: var(--text-primary); }
.app-dialog-input:focus { border-color: var(--accent-green); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-green) 18%, transparent); }
.app-dialog-actions { display: flex; justify-content: flex-end; gap: 8px; }
.app-dialog-button { min-width: 78px; min-height: 34px; padding: 0 14px; border: 1px solid transparent; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 700; transition: background 150ms ease, border-color 150ms ease, transform 150ms ease; }
.app-dialog-button:hover { transform: translateY(-1px); }
.app-dialog-button.secondary { border-color: rgba(255, 255, 255, 0.14); background: transparent; color: var(--text-secondary); }
.app-dialog-button.secondary:hover { background: rgba(255, 255, 255, 0.07); color: var(--text-primary); }
.app-dialog-button.primary { border-color: color-mix(in srgb, var(--accent-green) 55%, transparent); background: color-mix(in srgb, var(--accent-green) 22%, transparent); color: var(--accent-green-strong); }
.app-dialog-button.primary:hover { background: color-mix(in srgb, var(--accent-green) 34%, transparent); }

.app-dialog-enter-active, .app-dialog-leave-active { transition: opacity 160ms ease; }
.app-dialog-enter-active .app-dialog, .app-dialog-leave-active .app-dialog { transition: opacity 160ms ease, transform 160ms ease; }
.app-dialog-enter-from, .app-dialog-leave-to { opacity: 0; }
.app-dialog-enter-from .app-dialog, .app-dialog-leave-to .app-dialog { opacity: 0; transform: translateY(8px) scale(0.98); }
</style>
