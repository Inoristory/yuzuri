<template>
  <div class="app" :style="appThemeStyle">
    <a class="skip-link" href="#main-content">&#x8DF3;&#x8F6C;&#x5230;&#x4E3B;&#x8981;&#x5185;&#x5BB9;</a>
    <TitleBar :showLog="showLog" @toggle-log="showLog = !showLog" />
    <main id="main-content" class="main-content" :aria-busy="store.isDetecting || store.isLaunching">
      <ErrorBoundary friendly-message="页面渲染出错，请尝试刷新">
        <transition name="fade" mode="out-in">
          <GamePage v-if="currentGame" />
          <GameSelector v-else-if="currentCompany" />
          <CompanySelector v-else />
        </transition>
      </ErrorBoundary>
    </main>
    <div v-if="isOffline" class="offline-badge">&#x672A;&#x8FDE;&#x7F51;</div>
    <transition name="toast">
      <div v-if="showCloseToTrayHint" class="close-tray-hint">
        <span>已最小化到托盘，可在设置中关闭</span>
        <button class="hint-close" @click="showCloseToTrayHint = false">&times;</button>
      </div>
    </transition>
    <SettingsPanel v-if="store.showSettings" />
    <LogConsole v-if="showLog" />
    <DialogHost />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useGameStore } from './stores/game'
import TitleBar from './components/TitleBar.vue'
import CompanySelector from './components/CompanySelector.vue'
import GameSelector from './components/GameSelector.vue'
import GamePage from './components/GamePage.vue'
import SettingsPanel from './components/SettingsPanel.vue'
import LogConsole from './components/LogConsole.vue'
import ErrorBoundary from './components/ErrorBoundary.vue'
import DialogHost from './components/DialogHost.vue'

const store = useGameStore()
const currentCompany = computed(() => store.currentCompany)
const currentGame = computed(() => store.currentGame)
const showLog = ref(false)
const isOffline = ref(!navigator.onLine)
const systemAccentColor = ref<string | null>(null)
const showCloseToTrayHint = ref(false)
let removeSystemAccentListener: (() => void) | null = null
let closeToTrayHintTimer: ReturnType<typeof setTimeout> | null = null
let closeToTrayHintHideTimer: ReturnType<typeof setTimeout> | null = null

function normalizeSystemAccent(value: string | null): string | null {
  if (!value) return null
  const match = value.match(/^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/i)
  return match ? `#${match[1]}` : null
}

function onOnline() { isOffline.value = false }
function onOffline() { isOffline.value = true }

const appThemeStyle = computed<Record<string, string>>(() => {
  const accent = systemAccentColor.value || '#d8c27a'
  return {
    '--system-accent': accent,
    '--accent-green': accent,
    '--accent-green-strong': `color-mix(in srgb, ${accent} 72%, white)`,
    '--accent-green-dim': `color-mix(in srgb, ${accent} 16%, transparent)`,
    '--border-color': `color-mix(in srgb, ${accent} 34%, transparent)`,
    '--border-focus': `color-mix(in srgb, ${accent} 72%, transparent)`
  }
})

async function loadSystemAccent(): Promise<void> {
  try {
    systemAccentColor.value = normalizeSystemAccent(await window.api.getSystemAccentColor())
  } catch {
    systemAccentColor.value = null
  }

  removeSystemAccentListener = window.api.onSystemAccentColorChanged((color) => {
    systemAccentColor.value = normalizeSystemAccent(color)
  })
}

onMounted(() => {
  void loadSystemAccent()
  void store.init().catch((error: unknown) => console.error('Failed to initialize game store', error))
  window.addEventListener('keydown', handleGlobalShortcut)
  window.addEventListener('online', onOnline)
  window.addEventListener('offline', onOffline)
  if (store.closeToTray) {
    closeToTrayHintTimer = setTimeout(() => { showCloseToTrayHint.value = true }, 3000)
    closeToTrayHintHideTimer = setTimeout(() => { showCloseToTrayHint.value = false }, 10000)
  }
})

onUnmounted(() => {
  removeSystemAccentListener?.()
  window.removeEventListener('keydown', handleGlobalShortcut)
  window.removeEventListener('online', onOnline)
  window.removeEventListener('offline', onOffline)
  if (closeToTrayHintTimer) clearTimeout(closeToTrayHintTimer)
  if (closeToTrayHintHideTimer) clearTimeout(closeToTrayHintHideTimer)
})

function handleGlobalShortcut(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null
  if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName || '')) return
  if (event.repeat) return

  if (event.ctrlKey && event.key === 'Enter' && !store.isLaunching && !store.isRunning && currentGame.value) {
    event.preventDefault()
    void store.launchGame()
  }
  if (event.ctrlKey && event.key === '`') {
    event.preventDefault()
    showLog.value = !showLog.value
  }
}
</script>

<style>
:root {
  --bg-primary: #0e1314;
  --bg-secondary: #151a1b;
  --bg-card: #1b2020;
  --bg-elevated: #252a29;
  --surface-glass: rgba(14, 19, 19, 0.84);
  --bg-hover: rgba(226, 220, 183, 0.08);
  --bg-hover-strong: rgba(226, 220, 183, 0.14);
  --text-primary: #f1efe4;
  --text-secondary: #d4d6ca;
  --text-tertiary: #a3aaa1;
  --text-muted: #717b76;
  --text-placeholder: #535d59;
  --accent-green: #d8c27a;
  --accent-green-strong: #f0d98d;
  --accent-green-dim: rgba(216, 194, 122, 0.16);
  --accent-orange: #d8874f;
  --accent-cyan: #8fb7a6;
  --accent-red: #df766c;
  --border-color: rgba(216, 194, 122, 0.34);
  --border-subtle: rgba(226, 233, 221, 0.12);
  --border-strong: rgba(226, 233, 221, 0.2);
  --border-focus: rgba(216, 194, 122, 0.72);
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
  --radius-xl: 18px;
  --radius-full: 50%;
  --space-xs: 4px;
  --space-sm: 8px;
  --space-md: 12px;
  --space-lg: 16px;
  --space-xl: 24px;
  --space-2xl: 40px;
  --space-3xl: 60px;
  --text-hero: 48px;
  --text-h1: 40px;
  --text-h2: 32px;
  --text-h3: 18px;
  --text-body: 14px;
  --text-small: 12px;
  --text-tiny: 11px;
  --shadow-panel: 0 28px 80px rgba(0, 0, 0, 0.48);
  --shadow-card: 0 16px 40px rgba(0, 0, 0, 0.28);
  --shadow-lift: 0 20px 40px rgba(0, 0, 0, 0.32);
  --transition-fast: 0.15s ease;
  --transition-normal: 0.2s ease;
  --transition-slow: 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  --motion-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --motion-ease-standard: cubic-bezier(0.4, 0, 0.2, 1);
  --motion-fast: 150ms;
  --motion-standard: 220ms;
  --motion-slow: 320ms;
}

*, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }

html, body, #app {
  width: 100%; height: 100%; overflow: hidden;
  background-color: var(--bg-primary);
  color: var(--text-primary);
  font-family: Bahnschrift, 'Microsoft YaHei UI', 'Noto Sans SC', 'Segoe UI', sans-serif;
  font-size: var(--text-body); letter-spacing: 0;
}

.app { width: 100%; height: 100%; display: flex; flex-direction: column; }

.main-content {
  position: relative; flex: 1; overflow: hidden; isolation: isolate;
  background: radial-gradient(900px 480px at 92% -12%, rgba(143, 183, 166, 0.08), transparent 62%),
    radial-gradient(760px 420px at -8% 108%, rgba(216, 194, 122, 0.07), transparent 58%),
    var(--bg-primary);
  animation: content-in 0.4s ease;
}

.main-content::before {
  content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none; opacity: 0.22;
  background-image: linear-gradient(rgba(216, 194, 122, 0.055) 1px, transparent 1px),
    linear-gradient(90deg, rgba(216, 194, 122, 0.055) 1px, transparent 1px);
  background-size: 32px 32px;
  mask-image: linear-gradient(to bottom, black, transparent 78%);
}

.main-content::after {
  content: 'OPERATION DECK  //  LOCAL CONTROL';
  position: absolute; right: 28px; bottom: 18px; z-index: -1;
  color: rgba(216, 194, 122, 0.2); font-family: Consolas, monospace;
  font-size: 10px; letter-spacing: 2px; pointer-events: none;
}

@keyframes content-in { from { opacity: 0; } to { opacity: 1; } }

.skip-link {
  position: fixed; top: 8px; left: 50%; z-index: 50;
  padding: 9px 14px; border: 1px solid var(--border-focus); border-radius: 999px;
  background: var(--bg-secondary); color: var(--text-primary);
  box-shadow: var(--shadow-card);
  transform: translate(-50%, -150%); transition: transform var(--transition-fast);
}

.skip-link:focus { transform: translate(-50%, 0); }

.offline-badge {
  position: fixed; bottom: 12px; left: 12px; z-index: 2000;
  padding: 4px 10px; border-radius: 6px;
  background: rgba(255, 107, 120, 0.2); color: var(--accent-red);
  font-size: 11px; font-weight: 600; letter-spacing: 0.5px; pointer-events: none;
}

.close-tray-hint {
  position: fixed; top: 60px; left: 50%; z-index: 2000; transform: translateX(-50%);
  display: flex; align-items: center; gap: 10px; padding: 10px 18px;
  border: 1px solid var(--border-color); border-radius: var(--radius-md);
  background: var(--bg-elevated); color: var(--text-secondary);
  font-size: 13px; box-shadow: var(--shadow-card); backdrop-filter: blur(8px);
}

.hint-close { background: none; border: none; color: var(--text-muted); font-size: 18px; cursor: pointer; padding: 0 2px; line-height: 1; }
.hint-close:hover { color: var(--text-primary); }

.toast-enter-active { transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); }
.toast-leave-active { transition: all 0.2s ease; }
.toast-enter-from { opacity: 0; transform: translateX(-50%) translateY(-8px); }
.toast-leave-to { opacity: 0; transform: translateX(-50%) translateY(4px); }

.fade-enter-active, .fade-leave-active {
  transition: opacity var(--motion-standard) var(--motion-ease-standard),
    transform var(--motion-standard) var(--motion-ease-out),
    filter var(--motion-standard) var(--motion-ease-standard);
  will-change: opacity, transform, filter;
}

.fade-enter-from { opacity: 0; filter: blur(3px); transform: translate3d(0, 12px, 0) scale(0.985); }
.fade-leave-to { opacity: 0; filter: blur(2px); transform: translate3d(0, -8px, 0) scale(1.005); }

.company-panel, .banner {
  transition-duration: var(--motion-standard); transition-timing-function: var(--motion-ease-out);
  will-change: transform, flex-grow, filter;
}

.company-panel:hover, .company-panel:focus-visible, .banner:hover, .banner:focus-visible { transform: translate3d(4px, -2px, 0); }

.control-btn, .titlebar-recent-game, .primary-action, .action-settings, .quick-game-btn,
.settings-nav-item, .maintenance-btn, .btn-primary, .btn-secondary {
  transition-duration: var(--motion-fast); transition-timing-function: var(--motion-ease-standard);
}

.control-btn:active:not(:disabled), .titlebar-recent-game:active:not(:disabled),
.primary-action:active:not(:disabled), .action-settings:active:not(:disabled),
.quick-game-btn:active:not(:disabled), .settings-nav-item:active:not(:disabled),
.maintenance-btn:active:not(:disabled), .btn-primary:active:not(:disabled),
.btn-secondary:active:not(:disabled) { filter: brightness(0.94); }

button, [role='button'] { font: inherit; letter-spacing: 0; }

button, input, select, textarea {
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;
}

input[type='number']::-webkit-inner-spin-button,
input[type='number']::-webkit-outer-spin-button { margin: 0; appearance: none; -webkit-appearance: none; }

input[type='range'] {
  height: 4px;
  border: 0;
  border-radius: 999px;
  outline: 0;
  background: rgba(255, 255, 255, 0.16);
  cursor: pointer;
}
input[type='range']::-webkit-slider-runnable-track { height: 4px; border-radius: 999px; background: linear-gradient(90deg, var(--accent-green), color-mix(in srgb, var(--accent-green) 22%, rgba(255, 255, 255, 0.16))); }
input[type='range']::-webkit-slider-thumb { width: 13px; height: 13px; margin-top: -4.5px; border: 2px solid var(--bg-primary); border-radius: 50%; background: var(--accent-green-strong); box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent-green) 32%, transparent); cursor: pointer; appearance: none; -webkit-appearance: none; }
input[type='range']::-moz-range-track { height: 4px; border-radius: 999px; background: rgba(255, 255, 255, 0.16); }
input[type='range']::-moz-range-progress { height: 4px; border-radius: 999px; background: var(--accent-green); }
input[type='range']::-moz-range-thumb { width: 9px; height: 9px; border: 2px solid var(--bg-primary); border-radius: 50%; background: var(--accent-green-strong); cursor: pointer; }

input[type='checkbox'], input[type='radio'] { accent-color: var(--accent-green); }

summary { list-style: none; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
summary::before { content: ''; display: inline-block; width: 6px; height: 6px; margin: 0 8px 2px 1px; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: rotate(-45deg); transition: transform 150ms ease; }
details[open] > summary::before { transform: rotate(45deg); }
input, select, textarea { font: inherit; color: var(--text-primary); }
::selection { background: var(--accent-green); color: var(--bg-primary); }

::-webkit-scrollbar { width: 8px; height: 8px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { border: 2px solid transparent; border-radius: 999px; background: rgba(255, 255, 255, 0.16); background-clip: padding-box; }
::-webkit-scrollbar-thumb:hover { background: rgba(214, 255, 75, 0.42); background-clip: padding-box; }

button:focus-visible, input:focus-visible, summary:focus-visible, [role='button']:focus-visible {
  outline: 2px solid var(--accent-cyan); outline-offset: 3px;
}


/* Unified YUZURI tooltips: no native browser title bubbles. */
[data-tooltip] {
  position: relative;
}

[data-tooltip]::after {
  content: attr(data-tooltip);
  position: absolute;
  top: calc(100% + 8px);
  left: 50%;
  z-index: 10000;
  max-width: 220px;
  padding: 6px 9px;
  border: 1px solid color-mix(in srgb, var(--accent-green) 34%, rgba(255, 255, 255, 0.16));
  border-radius: 7px;
  background: rgba(8, 12, 17, 0.94);
  color: var(--text-primary);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: 0.02em;
  text-align: center;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transform: translate(-50%, -4px);
  transition: opacity 140ms ease, visibility 140ms ease, transform 140ms ease;
}

[data-tooltip][data-tooltip-placement='top']::after {
  top: auto;
  bottom: calc(100% + 8px);
  transform: translate(-50%, 4px);
}

[data-tooltip]:hover::after,
[data-tooltip]:focus-visible::after {
  opacity: 1;
  visibility: visible;
  transform: translate(-50%, 0);
}

[data-tooltip][data-tooltip-placement='right']::after {
  top: 50%;
  left: calc(100% + 8px);
  transform: translate(-4px, -50%);
}

[data-tooltip][data-tooltip-placement='right']:hover::after,
[data-tooltip][data-tooltip-placement='right']:focus-visible::after {
  transform: translate(0, -50%);
}

@media (prefers-reduced-motion: reduce) {
  [data-tooltip]::after { transition: none; }
}

button, input, select, textarea, .company-panel, .banner, .titlebar-recent, .titlebar-recent-game,
.game-icon-large, .game-info-area, .playtime-pill, .primary-action, .action-settings, .badge, .game-status,
.settings-panel, .settings-nav-item, .game-row, .maintenance-btn, .dialog-panel, .path-input, .browse-btn,
.btn-primary, .btn-secondary, .fp-container, .fp-action-btn, .log-console {
  border-radius: var(--radius-md) !important;
}

.control-btn { border-radius: var(--radius-sm) !important; }
.brand-mark i, .running-dot, .recent-dot, .detection-spinner { border-radius: 50% !important; }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; will-change: auto; }
  .fade-enter-from, .fade-leave-to { filter: none; transform: none; }
}
</style>

