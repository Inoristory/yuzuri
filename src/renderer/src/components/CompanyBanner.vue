<template>
  <article
    class="company-panel"
    :class="companyClass"
    :style="{ animationDelay: `${index * 0.12}s` }"
    role="button"
    tabindex="0"
    :aria-label="`选择 ${company.name}`"
    @click="selectCompany"
    @keydown.enter="selectCompany"
    @keydown.space.prevent="selectCompany"
  >
    <div class="panel-game-backgrounds" aria-hidden="true">
      <div v-for="game in company.games.slice(0, 1)" :key="game.id" class="panel-game-bg" :style="gameBackgroundStyle(game)">
        <img
          v-if="store.gameAssets[game.id]?.backgroundUrl"
          class="panel-game-image"
          :src="store.gameAssets[game.id]?.backgroundUrl || ''"
          alt=""
          loading="lazy"
          decoding="async"
          draggable="false"
        />
      </div>
    </div>

    <div v-if="isMihoyo || isKuro || isHypergryph" class="company-art-layer" :class="{ 'company-art-layer-kuro': isKuro, 'company-art-layer-hypergryph': isHypergryph }" aria-hidden="true">
      <template v-for="(game, artIndex) in companyArtGames" :key="`company-art-${game.id}`">
        <img
          v-if="store.gameAssets[game.id]?.companyArtUrl"
          class="company-art" :class="{ 'company-art-kuro': isKuro }"
          :src="store.gameAssets[game.id]?.companyArtUrl || ''"
          alt=""
          loading="eager"
          decoding="async"
          draggable="false"
          :style="companyArtStyle(artIndex)"
        />
      </template>
    </div>

    <div class="panel-overlay"></div>
    <span v-if="isMihoyo" class="mihoyo-slogan" aria-hidden="true">TECH OTAKUS&nbsp;&nbsp;SAVE THE WORLD</span>
    <span v-if="isKuro" class="kuro-slogan" aria-hidden="true">GREATNESS THROUGH CHALLENGES</span>
    <span v-if="isHypergryph" class="hypergryph-slogan" aria-hidden="true">OCEAN CAT</span>
    <div class="panel-content">
      <div class="company-name-horizontal">
        <div class="company-title-row">
          <h2>{{ company.name }}</h2>
          <span class="company-name-en">{{ company.nameEn }}</span>
        </div>
        <div class="company-meta-row">
          <span class="game-preview">{{ gamePreview() }}</span>
        </div>
      </div>
      <span class="panel-arrow" aria-hidden="true">OPEN <span>↗</span></span>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useGameStore } from '../stores/game'
import type { Company, GameInfo } from '../types/game'

const props = defineProps<{ company: Company; index: number }>()
const store = useGameStore()
const companyClass = computed(() => props.company.id.toLowerCase())
const isMihoyo = computed(() => companyClass.value === 'mihoyo')
const isKuro = computed(() => companyClass.value === 'kuro')
const isHypergryph = computed(() => companyClass.value === 'hypergryph')
const mihoyoArtOrder = ['honkai3', 'genshin', 'starrail', 'zzz']
const mihoyoArtGames = computed(() => {
  const gamesById = new Map(props.company.games.map(game => [game.id, game]))
  return mihoyoArtOrder
    .map(gameId => gamesById.get(gameId))
    .filter((game): game is GameInfo => !!game)
})
const kuroArtOrder = ['wutheringwaves', 'punishing']
const kuroArtGames = computed(() => {
  const gamesById = new Map(props.company.games.map(game => [game.id, game]))
  return kuroArtOrder
    .map(gameId => gamesById.get(gameId))
    .filter((game): game is GameInfo => !!game)
})
const hypergryphArtOrder = ['arknights', 'endfield']
const hypergryphArtGames = computed(() => {
  const gamesById = new Map(props.company.games.map(game => [game.id, game]))
  return hypergryphArtOrder
    .map(gameId => gamesById.get(gameId))
    .filter((game): game is GameInfo => !!game)
})
const companyArtGames = computed(() => {
  if (isMihoyo.value) return mihoyoArtGames.value
  if (isKuro.value) return kuroArtGames.value
  return hypergryphArtGames.value
})

onMounted(() => {
  for (const game of props.company.games) {
    if (!store.gameAssets[game.id]) {
      void store.loadGameAssets(game.id).catch(() => {})
    }
  }
})

function gameBackgroundStyle(game: GameInfo): Record<string, string> {
  return { background: store.gameAssets[game.id]?.background || 'linear-gradient(135deg, #151a20, #080a0d)' }
}

function companyArtStyle(index: number): Record<string, string> {
  return { '--company-art-delay': `${index * -6}s` }
}

function gamePreview(): string {
  return props.company.games
    .slice(0, 3)
    .map(game => game.nameEn || game.name)
    .join(' · ')
}
function selectCompany() {
  void store.selectCompany(props.company)
}
</script>

<style scoped>
.mihoyo { --company-accent-rgb: 255, 184, 107; }
.kuro { --company-accent-rgb: 122, 215, 229; }
.hypergryph { --company-accent-rgb: 214, 255, 75; }

.company-panel {
  position: relative;
  flex: 1 1 0;
  min-height: 120px;
  overflow: hidden;
  isolation: isolate;
  cursor: pointer;
  border: 1px solid rgba(var(--company-accent-rgb), 0.26);
  border-radius: var(--radius-md);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 12px 30px rgba(0, 0, 0, 0.14);
  animation: panel-in 0.5s ease both;
  transition: flex-grow 0.28s cubic-bezier(0.22, 1, 0.36, 1), filter 0.28s ease, border-color 0.28s ease, box-shadow 0.28s ease;
  will-change: flex-grow;
}

.company-panel:hover,
.company-panel:focus-visible {
  flex-grow: 2.05;
  filter: saturate(1.1) brightness(1.03);
  border-color: rgba(var(--company-accent-rgb), 0.62);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 18px 36px rgba(0, 0, 0, 0.24);
}

.company-panel::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  width: 100%;
  height: 2px;
  pointer-events: none;
  background: linear-gradient(90deg, rgb(var(--company-accent-rgb)), transparent 58%);
  opacity: 0.62;
  transition: opacity 0.28s ease;
}

.company-panel:hover::after,
.company-panel:focus-visible::after { opacity: 1; }
.company-panel:focus-visible { outline: 2px solid var(--accent-cyan); outline-offset: -2px; }

@keyframes panel-in {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

.panel-game-backgrounds { position: absolute; inset: 0; z-index: 0; display: flex; }

.panel-game-bg {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  margin-left: -18px;
  overflow: hidden;
  background-position: center;
  background-repeat: no-repeat;
  background-size: cover;
  clip-path: polygon(18px 0, 100% 0, calc(100% - 18px) 100%, 0 100%);
  filter: saturate(0.68) brightness(0.62);
  transition: filter 0.28s ease;
}

.panel-game-bg:first-child { margin-left: 0; clip-path: polygon(0 0, 100% 0, calc(100% - 18px) 100%, 0 100%); }
.panel-game-bg:last-child { clip-path: polygon(18px 0, 100% 0, 100% 100%, 0 100%); }
.company-panel:hover .panel-game-bg,
.company-panel:focus-visible .panel-game-bg { filter: saturate(0.9) brightness(0.78); }

.panel-game-image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  transform: scale(1.03);
  transition: transform 0.45s ease;
}

.company-panel:hover .panel-game-image,
.company-panel:focus-visible .panel-game-image { transform: scale(1.08); }

.panel-game-name {
  position: absolute;
  top: 11px;
  right: 10px;
  z-index: 2;
  max-width: calc(100% - 20px);
  overflow: hidden;
  padding: 4px 7px 4px 8px;
  border-left: 2px solid rgb(var(--company-accent-rgb));
  border-radius: 2px 5px 5px 2px;
  background: rgba(7, 10, 14, 0.64);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
  color: rgba(255, 255, 255, 0.9);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.35px;
  line-height: 1.1;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.72;
  transform: translateY(-3px);
  transition: opacity 0.2s ease, transform 0.2s ease, background 0.2s ease;
}

.company-panel:hover .panel-game-name,
.company-panel:focus-visible .panel-game-name { background: rgba(7, 10, 14, 0.78); opacity: 1; transform: translateY(0); }

.panel-overlay {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(90deg, rgba(11, 13, 16, 0.78), rgba(11, 13, 16, 0.28) 56%, rgba(11, 13, 16, 0.58));
  transition: background 0.28s ease;
}

.company-panel:hover .panel-overlay,
.company-panel:focus-visible .panel-overlay { background: linear-gradient(90deg, rgba(11, 13, 16, 0.68), rgba(11, 13, 16, 0.16) 56%, rgba(11, 13, 16, 0.4)); }

.panel-content { position: relative; z-index: 2; display: flex; align-items: center; width: 100%; height: 100%; gap: 16px; padding: 20px clamp(22px, 4vw, 56px); }
.company-name-horizontal { min-width: 0; }
.company-kicker { display: block; margin-bottom: 4px; color: rgb(var(--company-accent-rgb)); font-size: 11px; font-weight: 600; letter-spacing: 2px; }
.company-name-horizontal h2 { margin: 0 0 4px; color: var(--text-primary); font-size: clamp(22px, 2.2vw, 34px); font-weight: 700; letter-spacing: 0.015em; text-shadow: 0 8px 24px rgba(0, 0, 0, 0.36); }
.company-name-horizontal p { margin: 0 0 10px; color: var(--text-secondary); font-size: 12px; opacity: 0.72; letter-spacing: 3px; text-transform: uppercase; }

.game-count { display: inline-block; padding: 5px 12px; border: 1px solid rgba(var(--company-accent-rgb), 0.32); border-radius: 6px; background: rgba(8, 11, 15, 0.58); color: var(--text-secondary); font-size: 11px; }
.company-panel:hover .game-count,
.company-panel:focus-visible .game-count { color: rgb(var(--company-accent-rgb)); background: rgba(var(--company-accent-rgb), 0.12); }

.panel-arrow { margin-left: auto; color: rgb(var(--company-accent-rgb)); font-size: 12px; opacity: 0; transform: translateX(-8px); transition: opacity 0.22s ease, transform 0.22s ease; }
.panel-arrow span { margin-left: 6px; font-size: 16px; }
.company-panel:hover .panel-arrow,
.company-panel:focus-visible .panel-arrow { opacity: 1; transform: translateX(0); }

@media (max-width: 760px) {
  .panel-content { gap: 14px; padding: 16px; }

  .panel-arrow { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .company-panel,
  .panel-game-bg,
  .panel-arrow { animation: none; transition: none; }
}
</style>

<style scoped>

.company-panel { border-radius: 2px; border-color: rgba(var(--company-accent-rgb), 0.36); background: #141a19; box-shadow: inset 0 1px 0 rgba(242, 239, 228, 0.1), 0 16px 34px rgba(0, 0, 0, 0.3); }
.company-panel:hover, .company-panel:focus-visible { transform: translateX(5px); border-color: rgba(var(--company-accent-rgb), 0.78); box-shadow: inset 0 1px 0 rgba(242, 239, 228, 0.16), 0 20px 42px rgba(0, 0, 0, 0.4); }
.company-panel::before { content: ''; position: absolute; top: 0; right: 0; z-index: 4; width: 20px; height: 20px; border-top: 2px solid rgb(var(--company-accent-rgb)); border-right: 2px solid rgb(var(--company-accent-rgb)); opacity: 0.8; pointer-events: none; }
.company-kicker { color: var(--accent-orange); font-family: Consolas, monospace; letter-spacing: 1.6px; }
.company-name-horizontal h2 { font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif; letter-spacing: 0.04em; }
.game-count { border-radius: 2px; border-color: rgba(var(--company-accent-rgb), 0.42); background: rgba(13, 18, 17, 0.76); }
.panel-arrow { font-family: Consolas, monospace; }

</style>

<style scoped>
.company-panel {
  min-height: 0;
  flex-grow: 0;
  border-radius: 16px;
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), filter 220ms ease, border-color 220ms ease, box-shadow 220ms ease;
}

.company-panel:hover,
.company-panel:focus-visible {
  transform: translateY(-3px);
  filter: saturate(1.05) brightness(1.03);
}

.panel-game-backgrounds { display: block; }
.panel-game-bg { display: none; margin-left: 0; clip-path: none; filter: saturate(0.7) brightness(0.52); }
.panel-game-bg:first-child { display: block; clip-path: none; }
.panel-game-image { transform: scale(1.02); }
.panel-game-name { display: none; }
.company-panel:hover .panel-game-image,
.company-panel:focus-visible .panel-game-image { transform: scale(1.06); }

.panel-overlay {
  background: linear-gradient(90deg, rgba(8, 12, 16, 0.9), rgba(8, 12, 16, 0.5) 54%, rgba(8, 12, 16, 0.22)), linear-gradient(0deg, rgba(8, 12, 16, 0.78), transparent 64%);
}

.company-panel:hover .panel-overlay,
.company-panel:focus-visible .panel-overlay {
  background: linear-gradient(90deg, rgba(8, 12, 16, 0.82), rgba(8, 12, 16, 0.36) 54%, rgba(8, 12, 16, 0.12)), linear-gradient(0deg, rgba(8, 12, 16, 0.66), transparent 64%);
}

.panel-content { align-items: flex-end; padding: clamp(22px, 3vw, 42px); }
.company-name-horizontal { max-width: 78%; }
.company-kicker { margin-bottom: 8px; color: rgb(var(--company-accent-rgb)); font-family: Consolas, monospace; font-size: 10px; letter-spacing: 1.8px; }
.company-title-row { display: flex; align-items: flex-end; gap: 12px; min-width: 0; margin-bottom: 16px; }
.company-name-horizontal h2 { min-width: 0; margin: 0; color: var(--text-primary); font-size: clamp(24px, 3vw, 38px); line-height: 1; letter-spacing: 0.04em; white-space: nowrap; }
.company-featured .company-name-horizontal h2 { font-size: clamp(34px, 5vw, 64px); }
.company-featured .company-name-en { font-size: clamp(14px, 1.8vw, 22px); letter-spacing: 0.1em; line-height: 1; padding-bottom: 0.08em; }
.company-name-en { min-width: 0; overflow: hidden; color: rgba(241, 239, 228, 0.62); font-family: Bahnschrift, 'Segoe UI', sans-serif; font-size: clamp(10px, 1.1vw, 14px); font-weight: 500; letter-spacing: 0.08em; line-height: 1; padding-bottom: 0.08em; text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }

.company-meta-row { display: flex; align-items: center; gap: 10px; min-width: 0; }
.game-count { flex: 0 0 auto; padding: 6px 10px; border-color: rgba(var(--company-accent-rgb), 0.45); border-radius: 999px; background: rgba(8, 12, 16, 0.42); color: rgb(var(--company-accent-rgb)); font-family: Consolas, monospace; font-size: 10px; letter-spacing: 0.08em; }
.game-preview { min-width: 0; overflow: hidden; color: rgba(241, 239, 228, 0.58); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.panel-arrow { position: absolute; right: clamp(22px, 3vw, 42px); bottom: clamp(18px, 2.5vw, 32px); margin: 0; padding: 8px 0 2px 16px; color: rgb(var(--company-accent-rgb)); font-family: Consolas, monospace; font-size: 10px; letter-spacing: 0.14em; }
.panel-arrow span { margin-left: 8px; font-size: 18px; }

@media (max-width: 760px) {
  .panel-content { padding: 20px; }
  .company-featured .company-name-horizontal h2,
  .company-name-horizontal h2 { font-size: 30px; }
}
</style>

<style scoped>
/* Clean card silhouette: no decorative corner brackets or top-edge accent line. */
.company-panel,
.company-panel:hover,
.company-panel:focus-visible {
  border: 1px solid rgba(var(--company-accent-rgb), 0.22);
  box-shadow: 0 16px 34px rgba(0, 0, 0, 0.3);
}

.company-panel:hover,
.company-panel:focus-visible {
  border-color: rgba(var(--company-accent-rgb), 0.38);
  box-shadow: 0 20px 42px rgba(0, 0, 0, 0.4);
}

.company-panel::before,
.company-panel::after {
  display: none;
}
</style>

<style scoped>
/* MiHoYo publisher art: a quiet, sequential left-to-right drift behind the title. */
.company-art-layer {
  position: absolute;
  inset: 0;
  z-index: 1;
  overflow: hidden;
  pointer-events: none;
}

.company-art-layer::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background:
    linear-gradient(90deg, rgba(6, 10, 12, 0.76) 0%, rgba(6, 10, 12, 0.5) 42%, rgba(6, 10, 12, 0.18) 100%),
    linear-gradient(0deg, rgba(6, 10, 12, 0.36), transparent 68%);
}

.mihoyo-slogan {
  position: absolute;
  top: 16px;
  right: 14px;
  z-index: 3;
  color: rgba(241, 239, 228, 0.58);
  font-family: Consolas, 'Segoe UI', sans-serif;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.6px;
  line-height: 1;
  text-transform: uppercase;
  white-space: nowrap;
  writing-mode: vertical-rl;
  text-orientation: sideways;
  pointer-events: none;
}

.kuro-slogan,.hypergryph-slogan {
  position: absolute;
  top: 16px;
  right: 18px;
  z-index: 3;
  max-width: calc(100% - 36px);
  overflow: hidden;
  color: rgba(241, 239, 228, 0.58);
  font-family: Consolas, 'Segoe UI', sans-serif;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 1.2px;
  line-height: 1;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
  writing-mode: vertical-rl;
  text-orientation: sideways;
  pointer-events: none;
}

.company-art-layer-kuro .company-art,
.company-art-layer-hypergryph .company-art {
  left: 50%;
  right: auto;
  top: 0;
  width: auto;
  height: 100%;
  max-width: none;
  object-fit: contain;
  object-position: center;
  transform: translate3d(-50%, 0, 0);
  animation-name: kuro-art-crossfade;
  animation-duration: 12s;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
  animation-delay: var(--company-art-delay);
  will-change: opacity;
}

@keyframes kuro-art-crossfade {
  0%, 8% { opacity: 0; }
  16%, 50% { opacity: 0.76; }
  58%, 100% { opacity: 0; }
}

.company-art {
  position: absolute;
  left: 50%;
  right: auto;
  top: 0;
  width: auto;
  height: 100%;
  max-width: none;
  object-fit: contain;
  object-position: center;
  transform-origin: center;
  opacity: 0;
  filter: drop-shadow(0 16px 28px rgba(0, 0, 0, 0.24));
  animation-name: mihoyo-art-motion, mihoyo-art-opacity;
  animation-duration: 24s, 24s;
  animation-timing-function: linear, linear;
  animation-iteration-count: infinite, infinite;
  animation-delay: var(--company-art-delay), var(--company-art-delay);
  will-change: opacity, transform;
}

@keyframes mihoyo-art-motion {
  0% {
    transform: translate3d(-60%, 0, 0) scale(1.15);
  }
  24% {
    transform: translate3d(-20%, 0, 0) scale(1.15);
  }
  100% {
    transform: translate3d(-20%, 0, 0) scale(1.15);
  }
}

@keyframes mihoyo-art-opacity {
  0% { opacity: 0; }
  2% { opacity: 0.78; }
  18% { opacity: 0.72; }
  20% { opacity: 0.72; }
  24%, 100% { opacity: 0; }
}

@media (max-width: 760px) {
  .company-art {
    left: 50%;
    right: auto;
    top: 0;
    width: auto;
    height: 100%;
    max-width: none;
    opacity: 0.68;
  }
}

@media (prefers-reduced-motion: reduce) {
  .company-art {
    animation: none;
    opacity: 0.36;
    transform: translate3d(-50%, 0, 0) scale(1.15);
  }
}
</style>