<template>
  <div class="app">
    <a class="skip-link" href="#main-content">&#x8DF3;&#x8F6C;&#x5230;&#x4E3B;&#x8981;&#x5185;&#x5BB9;</a>
    <TitleBar :showLog="showLog" @toggle-log="showLog = !showLog" />
    <main id="main-content" class="main-content" :aria-busy="store.isDetecting || store.isLaunching">
      <transition name="fade" mode="out-in">
        <GamePage v-if="currentGame" />
        <GameSelector v-else-if="currentCompany" />
        <CompanySelector v-else />
      </transition>
    </main>
    <SettingsPanel v-if="store.showSettings" />
    <LogConsole v-if="showLog" />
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

const store = useGameStore()
const currentCompany = computed(() => store.currentCompany)
const currentGame = computed(() => store.currentGame)
const showLog = ref(false)

onMounted(() => {
  void store.init().catch((error) => console.error('Failed to initialize game store', error))
  window.addEventListener('keydown', handleGlobalShortcut)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalShortcut)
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
}
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body, #app {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: var(--bg-primary);
  color: var(--text-primary);
  font-family: Bahnschrift, 'Microsoft YaHei UI', 'Noto Sans SC', 'Segoe UI', sans-serif;
  font-size: var(--text-body);
  letter-spacing: 0;
}

.skip-link {
  position: fixed;
  top: 8px;
  left: 50%;
  z-index: 50;
  padding: 9px 14px;
  border: 1px solid var(--border-focus);
  border-radius: 999px;
  background: var(--bg-secondary);
  color: var(--text-primary);
  box-shadow: var(--shadow-card);
  transform: translate(-50%, -150%);
  transition: transform var(--transition-fast);
}

.skip-link:focus { transform: translate(-50%, 0); }

.app {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.main-content {
  position: relative;
  flex: 1;
  overflow: hidden;
  padding-top: 0;
  isolation: isolate;
  background:
    radial-gradient(900px 480px at 92% -12%, rgba(143, 183, 166, 0.08), transparent 62%),
    radial-gradient(760px 420px at -8% 108%, rgba(216, 194, 122, 0.07), transparent 58%),
    var(--bg-primary);
  animation: content-in 0.4s ease;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}

@keyframes content-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

.main-content::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  opacity: 0.22;
  background-image: linear-gradient(rgba(216, 194, 122, 0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(216, 194, 122, 0.055) 1px, transparent 1px);
  background-size: 32px 32px;
  mask-image: linear-gradient(to bottom, black, transparent 78%);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity var(--transition-normal, 0.2s ease), transform var(--transition-normal, 0.2s ease);
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(4px);
}

/* Shared button styles across components */
button,
[role='button'] {
  font: inherit;
}


button {
  letter-spacing: 0;
}

button:focus-visible,
[role='button']:focus-visible,
input:focus-visible,
select:focus-visible,
textarea:focus-visible {
  outline: 2px solid var(--accent-cyan);
  outline-offset: 2px;
}

::selection {
  background: rgba(207, 255, 82, 0.28);
  color: var(--text-primary);
}

::-webkit-scrollbar { width: 8px; height: 8px; }
::-webkit-scrollbar-track { background: rgba(255, 255, 255, 0.025); }
::-webkit-scrollbar-thumb { background: rgba(190, 224, 236, 0.18); border-radius: 999px; }
::-webkit-scrollbar-thumb:hover { background: rgba(190, 224, 236, 0.32); }

input,
select,
textarea {
  font: inherit;
  color: var(--text-primary);
}

::selection {
  background: var(--accent-green);
  color: var(--bg-primary);
}

::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  border: 2px solid transparent;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  background-clip: padding-box;
}

::-webkit-scrollbar-thumb:hover {
  background: rgba(214, 255, 75, 0.42);
  background-clip: padding-box;
}
button:focus-visible,
input:focus-visible,
summary:focus-visible,
[role='button']:focus-visible {
  outline: 2px solid var(--accent-cyan);
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
  }
}
</style>





.main-content::after { content: 'OPERATION DECK  //  LOCAL CONTROL'; position: absolute; right: 28px; bottom: 18px; z-index: -1; color: rgba(216, 194, 122, 0.2); font-family: Consolas, monospace; font-size: 10px; letter-spacing: 2px; pointer-events: none; }

<style>
/* Unified rounded-corner system across the launcher UI. */
button, input, select, textarea,
.company-panel, .banner, .titlebar-recent, .titlebar-recent-game,
.game-icon-large, .game-info-area, .playtime-pill,
.primary-action, .action-settings, .badge, .game-status,
.settings-panel, .settings-nav-item, .game-row, .maintenance-btn,
.dialog-panel, .path-input, .browse-btn, .btn-primary, .btn-secondary,
.fp-container, .fp-action-btn, .log-console {
  border-radius: var(--radius-md) !important;
}
.control-btn { border-radius: var(--radius-sm) !important; }
.brand-mark i, .running-dot, .recent-dot, .detection-spinner { border-radius: 50% !important; }
</style>
