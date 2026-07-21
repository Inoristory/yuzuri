<template>
  <div
    class="banner"
    :class="{ detected: props.game.exePath, invalid: store.invalidPaths[props.game.id] }"
    role="button"
    tabindex="0"
    :aria-label="`选择 ${props.game.name}`"
    :style="{ animationDelay: `${props.index * 0.07}s` }"
    @click="selectGame"
    @keydown.enter="selectGame"
    @keydown.space.prevent="selectGame"
  >
    <div
      v-if="store.gameAssets[props.game.id]?.backgroundUrl && !failedBg"
      class="banner-bg"
      :style="{ backgroundImage: `url('${store.gameAssets[props.game.id]?.backgroundUrl}')` }"
    ></div>
    <div
      v-else
      class="banner-bg banner-bg-fallback"
      :style="{ background: store.gameAssets[props.game.id]?.background || undefined }"
    ></div>
    <img
      v-if="store.gameAssets[props.game.id]?.backgroundUrl && !failedBg"
      :src="store.gameAssets[props.game.id]?.backgroundUrl || ''"
      alt=""
      loading="lazy"
      decoding="async"
      class="banner-probe"
      @error="markBgFailed"
    />
    <div class="banner-scrim"></div>

    <span class="banner-index">{{ String(props.index + 1).padStart(2, '0') }}</span>

    <div class="banner-title">
      <h2>{{ props.game.name }}</h2>
      <span v-if="props.game.nameEn" class="banner-title-en">{{ props.game.nameEn }}</span>
      <span class="banner-status">{{ statusLabel(props.game) }}</span>
    </div>


    <span class="banner-arrow" aria-hidden="true">→</span>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useGameStore } from '../stores/game'
import type { GameInfo } from '../types/game'

const props = defineProps<{
  game: GameInfo
  index: number
}>()

const store = useGameStore()
const failedBg = ref(false)

onMounted(() => {
  if (!store.gameAssets[props.game.id]) {
    store.loadGameAssets(props.game.id)
  }
})

function markBgFailed() {
  failedBg.value = true
}

function statusLabel(game: GameInfo): string {
  if (store.invalidPaths[game.id]) return '路径失效'
  return game.exePath ? '已安装' : '未检测到'
}

function selectGame() {
  void store.selectGame(props.game)
}
</script>

<style scoped>
.banner {
  position: relative;
  flex: 1 1 0;
  min-height: 56px;
  display: flex;
  align-items: center;
  overflow: hidden;
  cursor: pointer;
  border: 1px solid rgba(212, 227, 238, 0.1);
  border-radius: var(--radius-md);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
  isolation: isolate;
  animation: banner-in 0.5s ease both;
  transition: flex-grow 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.22s ease, box-shadow 0.22s ease;
  will-change: flex-grow;
}

.banner:hover,
.banner:focus-visible {
  flex-grow: 1.9;
  border-color: rgba(214, 255, 75, 0.42);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1), var(--shadow-lift);
}

@keyframes banner-in {
  from { opacity: 0; transform: translateX(-18px); }
  to { opacity: 1; transform: translateX(0); }
}

.banner-probe {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.banner-bg {
  position: absolute;
  inset: 0;
  z-index: -2;
  background-size: cover;
  background-position: center 32%;
  filter: saturate(0.72) brightness(0.55);
  transform: scale(1.02);
  transition: filter 0.22s ease, transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
}

.banner-bg-fallback {
  background-size: cover;
}

.banner-scrim {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(
    90deg,
    rgba(11, 13, 16, 0.92) 0%,
    rgba(11, 13, 16, 0.62) 34%,
    rgba(11, 13, 16, 0.34) 62%,
    rgba(11, 13, 16, 0.5) 100%
  );
  transition: background 0.26s ease;
}

.banner-index {
  flex-shrink: 0;
  width: clamp(56px, 7vw, 92px);
  text-align: center;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 1px;
  transition: color 0.18s ease;
}

.banner-title {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.banner-title h2 {
  margin: 0;
  font-size: clamp(22px, 3.4vw, 40px);
  font-weight: 750;
  letter-spacing: 0.01em;
  color: var(--text-primary);
  letter-spacing: 0;
  text-shadow: 0 4px 20px rgba(0, 0, 0, 0.55);
  line-height: 1.1;
}

.banner-status {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--text-tertiary);
  opacity: 0;
  transform: translateY(-2px);
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.banner:hover .banner-status,
.banner:focus-visible .banner-status {
  opacity: 1;
  transform: translateY(0);
}

.banner.detected .banner-status {
  color: var(--accent-green);
}

.banner.invalid .banner-status {
  color: var(--accent-red);
}


.banner-arrow {
  flex-shrink: 0;
  width: clamp(48px, 6vw, 80px);
  text-align: center;
  color: var(--text-muted);
  font-size: 20px;
  opacity: 0.5;
  transform: translate(-4px, 0);
  transition: color 0.18s ease, opacity 0.18s ease, transform 0.18s ease;
}

/* hover / focus state — expand via flex-grow */
.banner:hover .banner-bg,
.banner:focus-visible .banner-bg {
  filter: saturate(1.08) brightness(1);
  transform: scale(1.04);
}

.banner:hover .banner-scrim,
.banner:focus-visible .banner-scrim {
  background: linear-gradient(
    90deg,
    rgba(11, 13, 16, 0.82) 0%,
    rgba(11, 13, 16, 0.42) 38%,
    rgba(11, 13, 16, 0.12) 66%,
    rgba(11, 13, 16, 0.32) 100%
  );
}

.banner:hover .banner-index,
.banner:focus-visible .banner-index {
  color: var(--accent-green);
}

.banner:hover .banner-arrow,
.banner:focus-visible .banner-arrow {
  color: var(--accent-green);
  opacity: 1;
  transform: translate(0, 0);
}

.banner:focus-visible {
  outline: 2px solid var(--accent-cyan);
  outline-offset: -2px;
}

/* grayscale for undetected games, color on hover */
.banner:not(.detected) .banner-bg {
  filter: grayscale(1) brightness(0.5);
}

.banner:not(.detected):hover .banner-bg,
.banner:not(.detected):focus-visible .banner-bg {
  filter: grayscale(0) saturate(1) brightness(0.92);
}

.banner:not(.detected) .banner-title h2 {
  color: var(--text-secondary);
}

@media (prefers-reduced-motion: reduce) {
  .banner { animation: none; transition: none; }
  .banner-bg { transition: filter 0.2s ease; transform: none; }
  .banner:hover .banner-bg,
  .banner:focus-visible .banner-bg { transform: none; }
}
</style>






<style scoped>

.banner { border-radius: 2px; border-color: rgba(226, 233, 221, 0.15); background: #151b1b; box-shadow: inset 0 1px 0 rgba(242, 239, 228, 0.08), 0 12px 28px rgba(0, 0, 0, 0.24); }
.banner:hover, .banner:focus-visible { transform: translateX(6px); border-color: rgba(216, 194, 122, 0.72); box-shadow: inset 3px 0 0 var(--accent-green), 0 18px 36px rgba(0, 0, 0, 0.34); }
.banner-index { color: var(--accent-orange); font-family: Consolas, monospace; letter-spacing: 1.8px; }
.banner-title h2 { font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif; letter-spacing: 0.035em; }
.banner-status { font-family: Consolas, monospace; letter-spacing: 1.2px; }
.banner-arrow { color: var(--accent-green); font-family: Consolas, monospace; }

</style>

<style scoped>
/* Keep the English game name visible as a compact subtitle in the selector. */
.banner-title-en {
  overflow: hidden;
  color: rgba(226, 233, 221, 0.68);
  font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif;
  font-size: clamp(10px, 1.1vw, 14px);
  font-weight: 500;
  letter-spacing: 0.12em;
  line-height: 1.1;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.banner:not(.detected) .banner-title-en {
  color: rgba(212, 214, 202, 0.52);
}

@media (max-width: 760px) {
  .banner-title-en {
    font-size: 10px;
    letter-spacing: 0.06em;
  }
}
</style>
