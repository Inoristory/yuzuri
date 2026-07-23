<template>
  <div class="background-toolbar" role="toolbar" aria-label="&#x80CC;&#x666F;&#x63A7;&#x5236;" @click.stop>
    <div class="background-mode-dots" role="group" aria-label="&#x80CC;&#x666F;&#x6A21;&#x5F0F;">
      <button
        class="mode-dot"
        :class="{ active: mode === 'dynamic' }"
        type="button"
        data-tooltip-placement="top" data-tooltip="&#x52A8;&#x6001;&#x80CC;&#x666F;"
        aria-label="&#x52A8;&#x6001;&#x80CC;&#x666F;"
        :aria-pressed="mode === 'dynamic'"
        @click="emit('mode-change', 'dynamic')"
      >
        <span />
      </button>
      <button
        class="mode-dot"
        :class="{ active: mode === 'static' }"
        type="button"
        data-tooltip-placement="top" data-tooltip="&#x9759;&#x6001;&#x80CC;&#x666F;"
        aria-label="&#x9759;&#x6001;&#x80CC;&#x666F;"
        :aria-pressed="mode === 'static'"
        @click="emit('mode-change', 'static')"
      >
        <span />
      </button>
    </div>

    <button
      class="toolbar-btn"
      type="button"
      data-tooltip-placement="top" data-tooltip="&#x80CC;&#x666F;&#x8BBE;&#x7F6E;"
      aria-label="&#x80CC;&#x666F;&#x8BBE;&#x7F6E;"
      :aria-pressed="settingsOpen"
      @click="emit('open-settings')"
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3.5" y="4" width="17" height="16" rx="2.5" stroke="currentColor" stroke-width="1.7" />
        <circle cx="8.5" cy="9" r="1.4" fill="currentColor" />
        <path d="m5.5 17 4.2-4.2 2.9 2.9 2.1-2.1 3.8 3.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>

    <span class="toolbar-divider" aria-hidden="true" />

    <button
      class="toolbar-btn"
      type="button"
      data-tooltip-placement="top" data-tooltip="&#x590D;&#x5236;&#x80CC;&#x666F;&#x6587;&#x4EF6;"
      aria-label="&#x590D;&#x5236;&#x80CC;&#x666F;&#x6587;&#x4EF6;"
      :disabled="!hasSource"
      @click="emit('copy-file')"
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="8" y="8" width="11" height="11" rx="2" stroke="currentColor" stroke-width="1.7" />
        <path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4H6.5A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
      </svg>
    </button>

    <button
      class="toolbar-btn"
      type="button"
      data-tooltip-placement="top" data-tooltip="&#x53E6;&#x5B58;&#x4E3A;&#x80CC;&#x666F;&#x6587;&#x4EF6;"
      aria-label="&#x53E6;&#x5B58;&#x4E3A;&#x80CC;&#x666F;&#x6587;&#x4EF6;"
      :disabled="!hasSource"
      @click="emit('save-as')"
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M5 4h11l3 3v13H5V4Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
        <path d="M8 4v6h8V4M8 20v-6h8v6" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
      </svg>
    </button>

    <button
      class="toolbar-btn video-toggle-btn"
      :class="{ 'is-placeholder': !isVideo }"
      type="button"
      data-tooltip-placement="top" :data-tooltip="isPaused ? '&#x7EE7;&#x7EED;&#x64AD;&#x653E;&#x80CC;&#x666F;&#x89C6;&#x9891;' : '&#x6682;&#x505C;&#x80CC;&#x666F;&#x89C6;&#x9891;'"
      :aria-label="isPaused ? '&#x7EE7;&#x7EED;&#x64AD;&#x653E;&#x80CC;&#x666F;&#x89C6;&#x9891;' : '&#x6682;&#x505C;&#x80CC;&#x666F;&#x89C6;&#x9891;'"
      :aria-pressed="isPaused"
      :aria-hidden="!isVideo"
      :tabindex="isVideo ? 0 : -1"
      :disabled="!isVideo"
      @click="emit('toggle-video')"
    >
      <svg v-if="isPaused" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M8 5.2v13.6a1 1 0 0 0 1.55.83l9.54-6.8a1 1 0 0 0 0-1.66l-9.54-6.8A1 1 0 0 0 8 5.2Z" />
      </svg>
      <svg v-else viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <rect x="6" y="5" width="4" height="14" rx="1" />
        <rect x="14" y="5" width="4" height="14" rx="1" />
      </svg>
    </button>
  </div>
</template>

<script setup lang="ts">
type BackgroundMode = 'dynamic' | 'static'

defineProps<{
  mode: BackgroundMode
  hasSource: boolean
  isVideo: boolean
  isPaused: boolean
  settingsOpen: boolean
}>()

const emit = defineEmits<{
  'mode-change': [mode: BackgroundMode]
  'open-settings': []
  'copy-file': []
  'save-as': []
  'toggle-video': []
}>()
</script>

<style scoped>
.background-toolbar {
  position: absolute;
  left: 50%;
  bottom: 0;
  z-index: 24;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 5px 6px;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translate(-50%, 8px);
  transition: opacity 160ms ease, visibility 160ms ease, transform 160ms ease;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}


.background-mode-dots {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 4px;
}

.mode-dot,
.toolbar-btn {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: color-mix(in srgb, var(--monet-accent-strong, var(--text-primary)) 78%, white);
  cursor: pointer;
  transition: background-color 160ms ease, color 160ms ease, transform 160ms ease;
}

.mode-dot {
  width: 18px;
  height: 22px;
  border-radius: 50%;
}

.mode-dot span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--monet-accent, var(--accent-green)), var(--monet-accent-strong, var(--accent-green-strong)));
  transition: width 160ms ease, height 160ms ease, background-color 160ms ease, box-shadow 160ms ease;
}

.mode-dot:hover span {
  background: linear-gradient(135deg, var(--monet-accent-strong, var(--accent-green-strong)), white);
}

.mode-dot.active span {
  width: 9px;
  height: 9px;
  background: linear-gradient(135deg, var(--monet-accent, var(--accent-green)), var(--monet-accent-strong, var(--accent-green-strong)));
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--monet-accent, var(--accent-green)) 18%, transparent);
}

.toolbar-divider {
  width: 1px;
  height: 14px;
  margin: 0 1px;
  display: none;
}

.toolbar-btn svg {
  width: 17px;
  height: 17px;
}

.toolbar-btn:hover:not(:disabled),
.toolbar-btn[aria-pressed="true"] {
  background: transparent;
  color: color-mix(in srgb, var(--monet-accent-strong, var(--text-primary)) 88%, white);
  filter: drop-shadow(0 0 5px color-mix(in srgb, var(--monet-accent, var(--accent-green)) 42%, transparent));
  transform: translateY(-1px);
}

.toolbar-btn:disabled {
  cursor: not-allowed;
  color: rgba(245, 247, 242, 0.28);
}

.video-toggle-btn.is-placeholder {
  visibility: hidden;
  pointer-events: none;
  background: transparent;
}

</style>
