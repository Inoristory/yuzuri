<template>
  <div class="game-background-wrapper">
    <video
      v-if="showVideoBg"
      ref="videoRef"
      class="game-bg-video"
      :src="videoUrl || ''"
      :autoplay="!videoPaused"
      :muted="videoMuted"
      loop
      playsinline
      @loadedmetadata="syncVideoPlayback"
      @error="emit('video-error')"
    ></video>
    <div
      class="game-bg-overlay"
      :class="{ 'has-bg': (!!imageUrl && !bgLoadFailed) || showVideoBg }"
      :style="bgStyle"
    ></div>
    <img v-if="imageUrl" :src="imageUrl" alt="" class="asset-preload" @error="emit('bg-error')" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watch } from 'vue'

const props = defineProps<{
  imageUrl: string | null
  videoUrl: string | null
  showVideoBg: boolean
  bgLoadFailed: boolean
  gradient: string
  volume?: number
  videoPaused: boolean
}>()

const emit = defineEmits<{
  'bg-error': []
  'video-error': []
}>()

const videoRef = ref<HTMLVideoElement | null>(null)
const videoMuted = computed(() => (props.volume ?? 0) <= 0)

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

function syncVideoPlayback() {
  const el = videoRef.value
  if (!el) return
  el.volume = Math.max(0, Math.min(1, (props.volume ?? 0) / 100))
  el.muted = videoMuted.value
  if (!props.showVideoBg || props.videoPaused || document.hidden) {
    el.pause()
    return
  }
  el.play().catch(() => {})
}

watch(() => [props.volume, props.videoPaused, props.showVideoBg, props.videoUrl], syncVideoPlayback)

function onVisibilityChange() {
  syncVideoPlayback()
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange)
  syncVideoPlayback()
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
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
  background: linear-gradient(135deg, rgba(11, 13, 16, 0.62), rgba(11, 13, 16, 0.2) 54%, rgba(11, 13, 16, 0.1));
  z-index: 1;
}

.game-bg-overlay.has-bg::before {
  background: linear-gradient(135deg, rgba(11, 13, 16, 0.3), rgba(11, 13, 16, 0.08) 54%, rgba(11, 13, 16, 0));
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
