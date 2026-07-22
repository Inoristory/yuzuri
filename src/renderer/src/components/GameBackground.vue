<template>
  <div class="game-background-wrapper">
    <video
      v-if="showVideoBg"
      class="game-bg-video"
      :src="videoUrl || ''"
      autoplay
      muted
      loop
      playsinline
      @error="emit('video-error')"
    ></video>
    <div
      class="game-bg-overlay"
      :class="{ 'has-bg': (!!imageUrl && !bgLoadFailed) || showVideoBg }"
      :style="bgStyle"
    ></div>
    <img v-if="imageUrl" :src="imageUrl" alt="" class="asset-preload" @error="emit('bg-error')" />
    <button
      v-if="videoUrl"
      class="bg-mode-toggle"
      :class="{ active: useDynamic }"
      :aria-pressed="useDynamic"
      :title="useDynamic ? '\u5207\u6362\u4e3a\u9759\u6001\u80cc\u666f' : '\u5207\u6362\u4e3a\u52a8\u6001\u80cc\u666f'"
      @click="toggle"
    >
      {{ useDynamic ? '\u52a8\u6001\u80cc\u666f' : '\u9759\u6001\u80cc\u666f' }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  imageUrl: string | null
  videoUrl: string | null
  showVideoBg: boolean
  useDynamic: boolean
  bgLoadFailed: boolean
  gradient: string
}>()

const emit = defineEmits<{
  toggle: []
  'bg-error': []
  'video-error': []
}>()

const bgStyle = computed(() => {
  if (props.showVideoBg) return { background: 'transparent' }
  const img = props.imageUrl
  if (img && !props.bgLoadFailed) {
    return {
      background: `url("${img}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    }
  }
  return { background: props.gradient }
})

function toggle() {
  emit('toggle')
}
</script>

<style scoped>
.game-background-wrapper {
  position: absolute;
  inset: 0;
  z-index: 0;
}

.game-bg-video {
  position: absolute;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}

.bg-mode-toggle {
  position: absolute;
  top: 20px;
  right: clamp(20px, 4vw, 48px);
  z-index: 11;
  padding: 7px 10px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: var(--radius-sm);
  background: rgba(8, 11, 15, 0.58);
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.6px;
  backdrop-filter: blur(10px);
  transition: border-color var(--transition-fast), background var(--transition-fast), color var(--transition-fast);
}

.bg-mode-toggle:hover,
.bg-mode-toggle.active {
  border-color: rgba(122, 215, 229, 0.48);
  background: rgba(122, 215, 229, 0.14);
  color: var(--accent-cyan);
}

.game-bg-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-size: cover;
  background-position: center;
  z-index: 0;
}

.game-bg-overlay::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(135deg, rgba(11, 13, 16, 0.62), rgba(11, 13, 16, 0.2) 54%, rgba(11, 13, 16, 0.1)),
    linear-gradient(to top, rgba(11, 13, 16, 0.94), rgba(11, 13, 16, 0.4) 44%, rgba(11, 13, 16, 0.08));
  z-index: 1;
}

.game-bg-overlay.has-bg::before {
  background: linear-gradient(135deg, rgba(11, 13, 16, 0.3), rgba(11, 13, 16, 0.08) 54%, rgba(11, 13, 16, 0)),
    linear-gradient(to top, rgba(11, 13, 16, 0.92), rgba(11, 13, 16, 0.34) 44%, rgba(11, 13, 16, 0.02));
}

.asset-preload {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
</style>

<style scoped>
.game-bg-overlay::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background: radial-gradient(circle at 72% 28%, var(--monet-accent-soft, rgba(216, 194, 122, 0.14)), transparent 62%);
  mix-blend-mode: color;
  opacity: 0.46;
}
</style>
