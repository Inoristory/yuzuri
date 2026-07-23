<template>
  <div class="titlebar">
    <div class="titlebar-left">
      <span v-if="!showBack" class="app-title">YUZURI</span>
      <button v-else class="control-btn back" @click="goBack" data-tooltip="返回" aria-label="返回">
        <svg width="16" height="16" viewBox="0 0 20 20">
          <path d="M12 4L6 10L12 16" stroke="currentColor" stroke-width="2" fill="none"/>
        </svg>
      </button>
      <span v-if="pageSignal" class="app-signal">{{ pageSignal }}</span>
    </div>
    <div v-if="recentGameItems.length" class="titlebar-recent" aria-label="&#x6700;&#x8FD1;&#x542F;&#x52A8;&#x7684;&#x6E38;&#x620F;">
      <span class="titlebar-recent-label">&#x6700;&#x8FD1;&#x542F;&#x52A8;</span>
      <button
        v-for="(game, index) in recentGameItems"
        :key="game.id"
        class="titlebar-recent-game"
        :class="{ resume: index === 0 }"
        @click="openRecent(game.id)"
      >
        <span class="recent-dot"></span>
        {{ index === 0 ? '继续 ' : '' }}{{ game.name }}
      </button>
    </div>
    <div class="titlebar-controls">
      <button class="control-btn log-toggle" :class="{ active: showLog }" @click="$emit('toggle-log')" data-tooltip="日志 (Ctrl+`)">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 6h16M4 12h16M4 18h10"/>
        </svg>
      </button>
      <button class="control-btn settings" @click="openSettings" data-tooltip="设置" aria-label="打开设置">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="3"/>
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
        </svg>
      </button>
      <button class="control-btn minimize" @click="minimize" data-tooltip="最小化" aria-label="最小化">
        <svg width="12" height="12" viewBox="0 0 12 12"><rect x="2" y="5.5" width="8" height="1" fill="currentColor"/></svg>
      </button>
      <button class="control-btn close" @click="close" data-tooltip="关闭" aria-label="关闭">
        <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 2L10 10M10 2L2 10" stroke="currentColor" stroke-width="1"/></svg>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useGameStore } from '../stores/game'
import type { Company, GameInfo } from '../types/game'

const store = useGameStore()
withDefaults(defineProps<{ showLog?: boolean }>(), { showLog: false })
defineEmits<{ 'toggle-log': [] }>()

const showBack = computed(() =>
  !!store.currentCompany || !!store.currentGame
)
const pageSignal = computed(() => store.currentGame?.nameEn || store.currentCompany?.nameEn || '')

const recentGameItems = computed(() => store.recentGames
  .map((gameId: string) => store.getGameById(gameId))
  .filter((game: GameInfo | null): game is GameInfo => !!game)
  .slice(0, 2)
)

async function openRecent(gameId: string) {
  const game = store.getGameById(gameId)
  if (!game) return
  const company = store.companies.find((item: Company) => item.id === game.company)
  if (!company) return
  await store.selectCompany(company)
  await store.selectGame(game)
}

function minimize() {
  window.api.minimize()
}

function close() {
  window.api.close()
}

function openSettings() {
  store.showSettings = true
}

function goBack() {
  store.goBack()
}
</script>

<style scoped>
.titlebar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 42px;
  display: flex;
  align-items: center;
  z-index: 1000;
  border: 0;
  box-shadow: none;
  backdrop-filter: none;
  justify-content: space-between;
  -webkit-backdrop-filter: none;
  background: linear-gradient(to bottom, rgba(14, 19, 20, 0.98) 0%, rgba(14, 19, 20, 0.76) 42%, rgba(14, 19, 20, 0.22) 82%, rgba(14, 19, 20, 0) 100%);
  -webkit-app-region: drag;
  user-select: none;
}

.titlebar::after { display: none; }

.titlebar-left {
  display: flex;
  align-items: center;
  min-width: 218px;
  height: 42px;
}

.titlebar-left .control-btn.back {
  -webkit-app-region: no-drag;
}

.brand-mark {
  display: inline-flex;
  align-items: flex-end;
  gap: 3px;
  width: 22px;
  height: 18px;
  margin-left: 12px;
}

.brand-mark i {
  display: block;
  width: 4px;
  background: var(--accent-green);
  box-shadow: 0 0 10px rgba(216, 194, 122, 0.28);
  transform: skewX(-18deg);
  border-radius: 0;
}

.brand-mark i:nth-child(1) { height: 8px; opacity: 0.58; }
.brand-mark i:nth-child(2) { height: 14px; opacity: 0.8; }
.brand-mark i:nth-child(3) { height: 18px; }

.app-title {
  font-size: 11px;
  color: var(--text-secondary);
  padding: 0 14px 0 16px;
  font-weight: 750;
  letter-spacing: 2.2px;
  text-transform: uppercase;
  user-select: none;
  white-space: nowrap;
  font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif;
}

.app-signal {
  padding-left: 28px;
  color: var(--accent-orange);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1.6px;
  line-height: 1;
  text-transform: uppercase;
  white-space: nowrap;
  font-family: Consolas, monospace;
}

.titlebar-controls {
  display: flex;
  height: 42px;
  -webkit-app-region: no-drag;
}

.control-btn {
  width: 44px;
  height: 42px;
  border: none;
  border-left: 1px solid rgba(226, 233, 221, 0.04);
  border-radius: 0;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background var(--transition-fast), color var(--transition-fast), transform var(--transition-fast);
}

.control-btn:hover { background: var(--bg-hover); color: var(--text-primary); }
.control-btn:active { transform: translateY(1px); }
.control-btn.settings:hover { background: rgba(216, 194, 122, 0.14); color: var(--accent-green); }
.control-btn.log-toggle:hover,
.control-btn.log-toggle.active { background: rgba(143, 183, 166, 0.14); color: var(--accent-cyan); }
.control-btn.back:hover { background: rgba(143, 183, 166, 0.12); color: var(--accent-cyan); }
.control-btn.close:hover { background: var(--accent-red); color: var(--bg-primary); }

.titlebar-recent {
  position: absolute;
  top: 5px;
  left: 50%;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: min(720px, 48vw);
  height: 32px;
  padding: 3px 5px;
  overflow-x: auto;
  transform: translateX(-50%);
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  -webkit-app-region: no-drag;
}

.titlebar-recent-label {
  flex: 0 0 auto;
  padding: 0 9px 0 6px;
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.titlebar-recent-game {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  min-height: 26px;
  padding: 4px 9px;
  border: 0;
  border-radius: 2px;
  background: rgba(226, 220, 183, 0.06);
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 11px;
  white-space: nowrap;
  transition: background var(--transition-fast), color var(--transition-fast);
}

.titlebar-recent-game:hover,
.titlebar-recent-game.resume { background: rgba(216, 194, 122, 0.14); color: var(--accent-green-strong); }

.titlebar-recent-game .recent-dot {
  width: 5px;
  height: 5px;
  flex: 0 0 auto;
  background: var(--accent-orange);
  transform: rotate(45deg);
}

@media (max-width: 900px) {
  .titlebar-recent { max-width: 40vw; }
  .titlebar-recent-game:nth-of-type(n + 4) { display: none; }
}
@media (max-width: 680px) {
  .titlebar-recent { left: 46%; max-width: 34vw; }
  .titlebar-recent-label { display: none; }
  .app-signal { display: none; }
  .titlebar-left { min-width: 128px; }
}
</style>
