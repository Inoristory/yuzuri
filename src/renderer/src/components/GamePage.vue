<template>
  <div class="game-page">
    <video
      v-if="showVideoBackground"
      class="game-background-video"
      :src="backgroundVideoUrl || ''"
      autoplay
      muted
      loop
      playsinline
      @error="videoLoadFailed = true"
    ></video>
    <div
      class="game-background"
      :class="{ 'has-bg': (!!bgUrl && !bgLoadFailed) || showVideoBackground }"
      :style="bgStyle"
    ></div>
    <img v-if="bgUrl" :src="bgUrl" alt="" class="asset-preload" @error="bgLoadFailed = true" />
    <button
      v-if="backgroundVideoUrl"
      class="background-mode-toggle"
      :class="{ active: store.useDynamicBackgrounds }"
      :aria-pressed="store.useDynamicBackgrounds"
      :title="store.useDynamicBackgrounds ? '\u5207\u6362\u4e3a\u9759\u6001\u80cc\u666f' : '\u5207\u6362\u4e3a\u52a8\u6001\u80cc\u666f'"
      @click="toggleBackgroundMode"
    >
      {{ store.useDynamicBackgrounds ? '\u52a8\u6001\u80cc\u666f' : '\u9759\u6001\u80cc\u666f' }}
    </button>

    <div class="game-bottom-section">
      <div class="game-icon-switcher" @click.stop>
        <div
          v-if="quickSwitchGames.length"
          class="game-quick-switcher"
          role="group"
          aria-label="同厂商游戏快捷切换"
        >
          <button
            v-for="quickGame in quickSwitchGames"
            :key="quickGame.id"
            class="quick-game-btn"
            type="button"
            :aria-label="`切换到 ${quickGame.name}`"
            :title="quickGame.nameEn ? `${quickGame.name} / ${quickGame.nameEn}` : quickGame.name"
            @click.stop="quickSwitchGame(quickGame)"
          >
            <img
              v-if="store.gameAssets[quickGame.id]?.iconUrl"
              :src="store.gameAssets[quickGame.id]?.iconUrl || ''"
              :alt="quickGame.name"
              class="quick-game-icon"
            />
            <span v-else class="quick-game-fallback">{{ quickGame.name.charAt(0) }}</span>
          </button>
        </div>
        <div class="game-icon-large" :style="iconStyle">
          <img v-if="iconUrl && !iconLoadFailed" :src="iconUrl" alt="" class="game-icon-img" @error="iconLoadFailed = true" />
          <span v-else>{{ game?.name.charAt(0) }}</span>
        </div>
      </div>
      <div class="game-info-area">
        <div class="title-line">
          <h1 class="game-title">{{ game?.name }}</h1>
          <span v-if="game?.nameEn" class="game-title-en">{{ game.nameEn }}</span>

        </div>
        <div class="game-badges">
          <span v-if="serverLabel" class="badge server-badge">
            {{ serverLabel }}
          </span>
          <span class="game-status" :class="statusClass">
            {{ statusText }}
          </span>
          <span v-if="detectLabel" class="badge detect-badge" :class="game?.detectedVia || store.detectionMethods[game?.id || '']">
            {{ detectLabel }}
          </span>
          <span v-if="versionText" class="badge version-badge">
            v{{ versionText }}
          </span>
          <span v-if="runtimeText" class="badge runtime-badge">
            &#x5DF2;&#x8FD0;&#x884C; {{ runtimeText }}
          </span>
          <span v-if="showRunningBtn" class="badge pid-badge">
            PID: {{ runningPid || '\u83b7\u53d6\u4e2d\u2026' }}
          </span>
        </div>
      </div>
      <div class="game-actions">
        <div class="playtime-pill" :title="playtimeTooltip">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/>
            <path d="M12 7v5l3 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <strong>{{ totalPlaytimeText }}</strong>
        </div>

        <div class="primary-action-row">
          <div class="action-combo">
          <button
            v-if="showLaunchBtn"
            class="primary-action launch-btn"
            :class="{ launching: isLaunching }"
            :disabled="isLaunching"
            @click="handleLaunch"
          >
            <span v-if="isLaunching" class="loading-spinner"></span>
            <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.14-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14Z"/>
            </svg>
            <span>{{ isLaunching ? '\u542f\u52a8\u4e2d\u2026' : '\u542f\u52a8\u6e38\u620f' }}</span>
          </button>

          <button
            v-else-if="showRunningBtn"
            class="primary-action launch-btn running"
            :class="{ killing: isKilling }"
            :disabled="isKilling"
            @click="handleKillGame"
          >
            <span class="running-dot"></span>
            <span class="running-text">{{ runtimeText || (runningPid ? '\u6b63\u5728\u8fd0\u884c' : '\u83b7\u53d6 PID \u4e2d') }}</span>
            <span class="kill-text">&#x7ED3;&#x675F;&#x8FD0;&#x884C;</span>
          </button>

          <button v-else-if="showRunningBtn" class="primary-action launch-btn starting" disabled>
            <span class="starting-spinner"></span>
            <span>&#x6B63;&#x5728;&#x542F;&#x52A8;</span>
          </button>

          <button v-else class="primary-action install-action" :disabled="isInstalling" @click="handleInstall">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h3l1.5 2h6.5A2.5 2.5 0 0 1 20 9.5v7A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-9Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
              <path d="M12 10v5M9.5 12.5h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
            <span>{{ isInstalling ? '\u4e0b\u8f7d\u4e2d\u2026' : installActionLabel }}</span>
          </button>

          <button class="action-settings" title="&#x6E38;&#x620F;&#x8BBE;&#x7F6E;" aria-label="&#x6E38;&#x620F;&#x8BBE;&#x7F6E;" @click="showGameSettings = true">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 8.7a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6Z" stroke="currentColor" stroke-width="1.8"/>
              <path d="m19.4 15 .1.1a1.8 1.8 0 0 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3.1 1.3v.2a1.8 1.8 0 0 1-3.6 0v-.2a1.8 1.8 0 0 0-3.1-1.3l-.1.1a1.8 1.8 0 1 1-2.5-2.5l.1-.1A1.8 1.8 0 0 0 3.3 12a1.8 1.8 0 0 0-1.3-3.1h-.2a1.8 1.8 0 0 1 0-3.6H2a1.8 1.8 0 0 0 1.3-3.1l-.1-.1a1.8 1.8 0 1 1 2.5-2.5l.1.1A1.8 1.8 0 0 0 9 3.3a1.8 1.8 0 0 0 3.1-1.3v-.2a1.8 1.8 0 0 1 3.6 0V2a1.8 1.8 0 0 0 3.1 1.3l.1-.1a1.8 1.8 0 1 1 2.5 2.5l-.1.1A1.8 1.8 0 0 0 20.7 9h.2a1.8 1.8 0 0 1 0 3.6h-.2a1.8 1.8 0 0 0-1.3 2.4Z" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
          </div>
        </div>

        <p v-if="!isInstalled && !isLaunching" class="locate-hint">
          &#x5DF2;&#x5B89;&#x88C5;&#xFF1F;<span class="locate-link" @click="handleLocate">&#x5B9A;&#x4F4D;&#x6E38;&#x620F;</span>
        </p>
        <div v-if="showRunningBtn" class="running-tooltip">
          {{ game?.name }} (PID: {{ runningPid || '&#x6B63;&#x5728;&#x83B7;&#x53D6;...' }})
        </div>
      </div>
    </div>

    <transition name="toast">
      <div v-if="showSuccessToast" class="success-toast">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10" stroke="#00e676" stroke-width="2"/>
          <path d="M8 12L11 15L16 9" stroke="#00e676" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span>鍚姩鎴愬姛</span>
      </div>
    </transition>

    <transition name="toast">
      <div v-if="store.launchError" class="error-toast">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10" stroke="#ff6b6b" stroke-width="2"/>
          <path d="M12 8V13" stroke="#ff6b6b" stroke-width="2" stroke-linecap="round"/>
          <circle cx="12" cy="16" r="1" fill="#ff6b6b"/>
        </svg>
        <span>{{ store.launchError }}</span>
        <button class="toast-close" @click="store.launchError = null">&times;</button>
      </div>
    </transition>

    <GameSettingsPanel
      :show="showGameSettings"
      :game="game"
      @close="showGameSettings = false"
      @locate="handleLocateFromSettings"
      @background-change="customBackgroundUrl = $event"
    />
    <InstallPathDialog
      :show="showInstallDialog"
      :game="game"
      :default-path="defaultInstallPath"
      :required-bytes="installRequiredBytes"
      @close="showInstallDialog = false"
      @confirm="handleInstallConfirm"
    />
    <DownloadFloating
      :game-name="downloadGameName"
      :progress="downloadProgress"
      :is-paused="downloadPaused"
      :is-active="showDownloadFloating"
      @pause="handlePauseDownload"
      @resume="handleResumeDownload"
      @cancel="handleCancelDownload"
    />

  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useGameStore } from '../stores/game'
import InstallPathDialog from './InstallPathDialog.vue'
import GameSettingsPanel from './GameSettingsPanel.vue'
import DownloadFloating from './DownloadFloating.vue'
import type { DownloadProgress } from '../types/electron'
import type { GameInfo } from '../types/game'

const store = useGameStore()
const game = computed(() => store.currentGame)
const { isLaunching, isRunning, runningPid, launchPhase } = storeToRefs(store)
const showSuccessToast = ref(false)
const now = ref(Date.now())
const totalPlaytimeMs = ref(0)
const isKilling = ref(false)
const isInstalling = ref(false)
const showInstallDialog = ref(false)
const showGameSettings = ref(false)
const customBackgroundUrl = ref<string | null>(null)
const defaultInstallPath = ref('')
const installRequiredBytes = ref(0)
const showDownloadFloating = ref(false)
const downloadProgress = ref<DownloadProgress | null>(null)
const downloadPaused = ref(false)
const downloadGameId = ref<string | null>(null)
const downloadGameName = ref('')
const iconLoadFailed = ref(false)
const bgLoadFailed = ref(false)
const videoLoadFailed = ref(false)
let toastTimer: ReturnType<typeof setTimeout> | null = null
let runtimeTimer: ReturnType<typeof setInterval> | null = null
let removeMaintenanceProgressListener: (() => void) | null = null

onUnmounted(() => {
  if (toastTimer) clearTimeout(toastTimer)
  if (runtimeTimer) clearInterval(runtimeTimer)
  removeMaintenanceProgressListener?.()
})

const assets = computed(() => game.value?.id ? store.gameAssets[game.value.id] : null)
const bg = computed(() => assets.value?.background || 'linear-gradient(135deg, #1a0a00 0%, #2d1810 50%, #0a0a0f 100%)')
const bgUrl = computed(() => customBackgroundUrl.value || assets.value?.backgroundUrl || null)
const backgroundVideoUrl = computed(() => assets.value?.backgroundVideoUrl || null)
const showVideoBackground = computed(() =>
  !!backgroundVideoUrl.value && store.useDynamicBackgrounds && !videoLoadFailed.value
)
const bgStyle = computed(() => {
  if (showVideoBackground.value) return { background: 'transparent' }

  const image = bgUrl.value
  if (image && !bgLoadFailed.value) {
    return {
      background: `url("${image}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    }
  }
  return { background: bg.value }
})
const iconUrl = computed(() => assets.value?.iconUrl || null)
const iconStyle = computed(() => ({
  background: bg.value,
  backgroundColor: 'transparent'
}))

const quickSwitchGames = computed(() => {
  const currentId = game.value?.id
  return (store.currentCompany?.games || []).filter(item => item.id !== currentId)
})

const serverLabel = computed(() => {
  const serverId = game.value?.server || (game.value?.id ? store.gameServers[game.value.id] : null)
  return store.getServerLabel(serverId)
})

const detectLabel = computed(() => {
  const method = game.value?.detectedVia || (game.value?.id ? store.detectionMethods[game.value.id] : null)
  return store.getDetectMethodLabel(method)
})

const versionText = computed(() => {
  return game.value?.version || (game.value?.id ? store.gameVersions[game.value.id] : null)
})

const statusText = computed(() => {
  if (!game.value?.exePath) return '\u672a\u5b89\u88c5'
  if (game.value.id && store.invalidPaths[game.value.id]) return '\u8def\u5f84\u5931\u6548'
  if (launchPhase.value === 'detecting') return '\u68c0\u6d4b\u4e2d'
  if (launchPhase.value === 'launching') return '\u6b63\u5728\u542f\u52a8'
  if (launchPhase.value === 'failed') return '\u542f\u52a8\u5931\u8d25'
  if (isRunning.value) return runningPid.value ? '\u8fd0\u884c\u4e2d' : '\u6b63\u5728\u542f\u52a8'
  return '\u5df2\u5b89\u88c5'
})

const statusClass = computed(() => ({
  detected: !!game.value?.exePath && !store.invalidPaths[game.value.id],
  invalid: !!game.value?.id && store.invalidPaths[game.value.id],
  running: isRunning.value,
  detecting: launchPhase.value === 'detecting',
  launching: launchPhase.value === 'launching',
  failed: launchPhase.value === 'failed'
}))

const isInstalled = computed(() =>
  !!game.value?.exePath && !store.invalidPaths[game.value.id]
)

const showLaunchBtn = computed(() => isInstalled.value && !isRunning.value)
const showRunningBtn = computed(() => isInstalled.value && isRunning.value)
const installActionLabel = computed(() => {
  if (game.value?.exePath) return '\u91cd\u65b0\u5b9a\u4f4d'
  return game.value?.company === 'miHoYo' ? '\u5b89\u88c5\u6e38\u620f' : '\u5b9a\u4f4d\u6e38\u620f'
})
const totalPlaytimeText = computed(() => {
  const totalMinutes = Math.max(0, Math.floor(totalPlaytimeMs.value / 60000))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return hours > 0 ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${minutes}m`
})
const playtimeTooltip = computed(() => `\u7d2f\u8ba1\u6e38\u620f\u65f6\u957f ${totalPlaytimeText.value}`)

const runtimeText = computed(() => {
  if (!store.runningSince || !isRunning.value) return ''
  const totalSeconds = Math.max(0, Math.floor((now.value - store.runningSince) / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return hours > 0
    ? `${hours}\u5c0f\u65f6 ${String(minutes).padStart(2, '0')}\u5206`
    : `${minutes}\u5206${String(seconds).padStart(2, '0')}\u79d2`
})

async function loadPlaytime() {
  const gameId = game.value?.id
  if (!gameId) {
    totalPlaytimeMs.value = 0
    return
  }
  try {
    const summary = await window.api.getPlaytimeSummary(gameId)
    if (game.value?.id === gameId) totalPlaytimeMs.value = summary.totalMs
  } catch {
    totalPlaytimeMs.value = 0
  }
}

async function preloadQuickSwitchAssets() {
  await Promise.all(quickSwitchGames.value.map(quickGame => store.loadGameAssets(quickGame.id)))
}

async function quickSwitchGame(nextGame: GameInfo) {
  await store.selectGame(nextGame)
}

watch(() => game.value?.id, () => {
  iconLoadFailed.value = false
  bgLoadFailed.value = false
  videoLoadFailed.value = false
  void loadPlaytime()
  void preloadQuickSwitchAssets()
  if (game.value) void store.detectGameDetails(game.value)
}, { immediate: true })

onMounted(() => {
  runtimeTimer = setInterval(() => { now.value = Date.now() }, 1000)
  removeMaintenanceProgressListener = window.api.onGameMaintenanceProgress(({ gameId, progress }) => {
    if (downloadGameId.value !== gameId) return
    downloadProgress.value = progress
    if (progress.phase === 'done') downloadPaused.value = false
  })
})

async function handleLaunch() {
  const ok = await store.launchGame()
  if (ok) {
    showSuccessToast.value = true
    toastTimer = setTimeout(() => { showSuccessToast.value = false }, 2500)
  }
}

async function handleInstall() {
  if (!game.value?.id) return
  if (game.value.company !== 'miHoYo') {
    await handleLocate()
    return
  }
  store.launchError = null
  defaultInstallPath.value = ''
  installRequiredBytes.value = 0
  try {
    const info = await window.api.checkGameUpdate(game.value.id)
    if (info.error) {
      store.launchError = info.error
      return
    }
    installRequiredBytes.value = info.downloadSize || 0
  } catch {}
  showInstallDialog.value = true
}

async function handleInstallConfirm(path: string) {
  if (!game.value?.id) return
  showInstallDialog.value = false
  isInstalling.value = true
  store.launchError = null
  try {
    downloadGameId.value = game.value.id
    downloadGameName.value = game.value.name
    downloadProgress.value = null
    downloadPaused.value = false
    showDownloadFloating.value = true
    const result = await window.api.installGame(game.value.id, game.value.server || store.gameServers[game.value.id] || null, path)
    if (!result.success) {
      showDownloadFloating.value = false
      downloadProgress.value = null
      downloadPaused.value = false
      downloadGameId.value = null
      downloadGameName.value = ''
      store.launchError = result.message || '\u5b89\u88c5\u6e38\u620f\u5931\u8d25'
      return
    }
    if (result.gamePath) await store.setGamePath(game.value.id, result.gamePath)
    showDownloadFloating.value = false
    downloadProgress.value = null
    downloadGameId.value = null
    downloadGameName.value = ''
    showSuccessToast.value = true
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { showSuccessToast.value = false }, 2500)
  } catch (error) {
    showDownloadFloating.value = false
    downloadProgress.value = null
    downloadPaused.value = false
    downloadGameId.value = null
    downloadGameName.value = ''
    store.launchError = `\u5b89\u88c5\u5931\u8d25\uff1a${String(error)}`
  } finally {
    isInstalling.value = false
  }
}

async function handlePauseDownload() {
  if (await window.api.pauseDownload()) downloadPaused.value = true
}

async function handleResumeDownload() {
  if (await window.api.resumeDownload()) downloadPaused.value = false
}

async function handleCancelDownload() {
  if (await window.api.cancelDownload()) {
    showDownloadFloating.value = false
    downloadProgress.value = null
    downloadPaused.value = false
    downloadGameId.value = null
    downloadGameName.value = ''
  }
}

async function handleLocateFromSettings() {
  showGameSettings.value = false
  await handleLocate()
}

async function handleLocate() {
  if (!game.value?.id) return
  await store.locateGame(game.value.id)
}

async function handleKillGame() {
  if (!game.value?.id || isKilling.value) return
  const confirmed = window.confirm(`\u786e\u5b9a\u8981\u7ed3\u675f ${game.value.name} \u5417\uff1f\n\u672a\u4fdd\u5b58\u7684\u8fdb\u5ea6\u53ef\u80fd\u4f1a\u4e22\u5931\u3002`)
  if (!confirmed) return
  isKilling.value = true
  await store.killGame()
  isKilling.value = false
}

function toggleBackgroundMode() {
  store.useDynamicBackgrounds = !store.useDynamicBackgrounds
  void store.saveSettings()
}
</script>

<style scoped>

.game-page {
  width: 100%;
  height: 100%;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  background: var(--bg-primary);
  overflow: hidden;
}

.game-background-video {
  position: absolute;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}

.background-mode-toggle {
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

.background-mode-toggle:hover,
.background-mode-toggle.active {
  border-color: rgba(122, 215, 229, 0.48);
  background: rgba(122, 215, 229, 0.14);
  color: var(--accent-cyan);
}

.game-background {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-size: cover;
  background-position: center;
  z-index: 0;
}

.asset-preload {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.game-background::before {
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

.game-background.has-bg::before {
  background: linear-gradient(135deg, rgba(11, 13, 16, 0.3), rgba(11, 13, 16, 0.08) 54%, rgba(11, 13, 16, 0)),
    linear-gradient(to top, rgba(11, 13, 16, 0.92), rgba(11, 13, 16, 0.34) 44%, rgba(11, 13, 16, 0.02));
}

.game-bottom-section {
  position: relative;
  z-index: 10;
  display: grid;
  align-items: end;
  gap: clamp(16px, 2.2vw, 28px);
  padding: 0 clamp(18px, 5vw, 64px) clamp(24px, 5vh, 48px);
  width: 100%;
  background: linear-gradient(180deg, transparent 0%, rgba(7, 11, 16, 0.82) 30%, rgba(7, 11, 16, 0.98) 100%);
  border-top: 1px solid rgba(190, 224, 236, 0.06);
  grid-template-columns: auto minmax(0, 1fr) auto;
}

.game-icon-large {
  width: 104px;
  height: 104px;
  border-radius: 22px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background-color: rgba(17, 22, 27, 0.74);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36px;
  font-weight: 700;
  color: var(--text-primary);
  overflow: hidden;
  flex-shrink: 0;
  border-color: rgba(255, 255, 255, 0.22);
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.34), 0 0 0 6px rgba(7, 11, 16, 0.28);
}

.game-icon-large span {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.game-icon-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  padding: 10px;
  box-sizing: border-box;
  border-radius: inherit;
}

.game-info-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 18px 20px;
  border: 1px solid rgba(190, 224, 236, 0.12);
  border-radius: 18px;
  background: linear-gradient(135deg, rgba(13, 20, 27, 0.72), rgba(9, 14, 20, 0.46));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 16px 34px rgba(0, 0, 0, 0.18);
  backdrop-filter: blur(12px);
}

.game-info-area::before {
  content: '褰撳墠娓告垙';
  color: var(--text-tertiary);
  font-size: 11px;
  letter-spacing: 2px;
  font-weight: 600;
}

.title-line {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.game-title {
  font-size: clamp(26px, 3vw, 38px);
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
  text-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}


.game-actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  min-width: 300px;
  gap: 10px;
}

.playtime-pill {
  align-self: flex-end;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  min-height: 42px;
  padding: 8px 18px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 999px;
  background: rgba(24, 31, 39, 0.76);
  color: rgba(244, 247, 248, 0.9);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(12px);
}

.playtime-pill svg { color: var(--accent-cyan); }
.playtime-pill strong { font-size: 16px; font-weight: 700; letter-spacing: 0.2px; }

.primary-action-row {
  display: flex;
  align-items: stretch;
  justify-content: flex-end;
  gap: 8px;
}

.primary-action {
  flex: 1;
  min-width: 0;
  min-height: 56px;
  border-radius: 16px 0 0 16px;
}

.primary-action.launch-btn { border-radius: 14px; }
.primary-action.install-action {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 14px 22px;
  border: 0;
  background: rgba(224, 228, 242, 0.78);
  color: #111721;
  cursor: pointer;
  font-size: 17px;
  font-weight: 700;
  transition: transform var(--transition-fast), background var(--transition-fast), color var(--transition-fast);
}
.primary-action.install-action:hover { background: #f1f3fb; transform: translateY(-1px); }

.action-settings {
  width: 62px;
  min-height: 56px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border: 1px solid rgba(190, 224, 236, 0.12);
  border-radius: 14px;
  background: rgba(224, 228, 242, 0.78);
  color: #111721;
  cursor: pointer;
  transition: background var(--transition-fast), color var(--transition-fast);
}
.action-settings:hover { background: #f1f3fb; color: #000; }

.primary-action-row .launch-btn { min-width: 0; }
.primary-action-row .launch-btn.running,
.primary-action-row .launch-btn.starting { border-radius: 14px; }


.game-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.badge {
  font-size: 11px;
  padding: 4px 9px;
  border-radius: 999px;
  display: inline-block;
  border-color: var(--border-subtle);
}

.server-badge {
  background: rgba(122, 215, 229, 0.15);
  color: var(--accent-cyan);
  border: 1px solid rgba(122, 215, 229, 0.2);
}

.detect-badge.registry {
  background: var(--accent-green-dim);
  color: var(--accent-green);
  border: 1px solid rgba(214, 255, 75, 0.2);
  border-color: rgba(214, 255, 75, 0.22);
}

.detect-badge.scan {
  background: rgba(255, 184, 107, 0.1);
  color: #ffcf94;
  border: 1px solid rgba(255, 193, 7, 0.2);
  border-color: rgba(255, 184, 107, 0.22);
}

.detect-badge.custom {
  background: rgba(122, 215, 229, 0.15);
  color: var(--accent-cyan);
  border: 1px solid rgba(122, 215, 229, 0.2);
}

.version-badge {
  background: rgba(255, 255, 255, 0.08);
  color: #9ca3af;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.game-status {
  font-size: 12px;
  padding: 5px 10px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-tertiary);
  display: inline-block;
}

.game-status.detected {
  background: var(--accent-green-dim);
  color: var(--accent-green);
}

.game-status.invalid {
  background: rgba(255, 107, 120, 0.15);
  color: var(--accent-red);
}

.game-status.failed {
  background: rgba(255, 107, 120, 0.18);
  color: var(--accent-red);
}

.game-status.detecting,
.game-status.launching {
  background: rgba(255, 184, 107, 0.12);
  color: #ffcf94;
}

.runtime-badge {
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.72);
}

.pid-badge {
  background: rgba(122, 215, 229, 0.12);
  color: var(--accent-cyan);
  font-variant-numeric: tabular-nums;
}

.launch-btn {
  min-width: 180px;
  justify-content: center;
  padding: 14px 22px;
  font-size: 18px;
  font-weight: 600;
  border: none;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all var(--transition-slow, 0.3s cubic-bezier(0.4, 0, 0.2, 1));
  background: var(--accent-green);
  color: var(--bg-primary);
  display: flex;
  align-items: center;
  gap: var(--space-md, 12px);
  box-shadow: 0 8px 24px rgba(214, 255, 75, 0.14);
}

.launch-btn:hover:not(.disabled):not(.launching):not(.running) {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(214, 255, 75, 0.24);
}

.launch-btn.disabled {
  background: rgba(255, 255, 255, 0.1);
  color: #8892a0;
  cursor: not-allowed;
}

.launch-btn.launching {
  background: rgba(214, 255, 75, 0.3);
  cursor: wait;
}

.launch-btn.running {
  background: rgba(214, 255, 75, 0.1);
  color: var(--accent-green);
  cursor: pointer;
  gap: 8px;
  position: relative;
  border: 1px solid rgba(214, 255, 75, 0.26);
}

.launch-btn.running .kill-text {
  display: none;
}

.launch-btn.running:hover {
  background: rgba(255, 107, 120, 0.13);
  color: var(--accent-red);
  gap: 8px;
  border-color: rgba(255, 107, 120, 0.34);
}

.launch-btn.running:hover .running-dot {
  display: none;
}

.launch-btn.running:hover .running-text {
  display: none;
}

.launch-btn.running:hover .kill-text {
  display: inline;
}

.launch-btn.running.killing {
  background: rgba(255, 107, 120, 0.2);
  color: var(--accent-red);
  cursor: wait;
  opacity: 0.6;
  border-color: rgba(255, 107, 120, 0.42);
}

.launch-btn.starting {
  background: rgba(255, 193, 7, 0.12);
  color: #ffc107;
  cursor: default;
  gap: 10px;
}

.starting-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 193, 7, 0.3);
  border-top-color: #ffc107;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.running-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent-green);
  animation: pulse-dot 1.5s ease-in-out infinite;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; box-shadow: 0 0 0 0 rgba(214, 255, 75, 0.4); }
  50% { opacity: 0.6; box-shadow: 0 0 0 6px rgba(214, 255, 75, 0); }
}

.running-wrapper {
  position: relative;
}

.running-tooltip {
  position: absolute;
  bottom: calc(100% + 12px);
  left: 50%;
  transform: translateX(-50%);
  background: rgba(17, 22, 27, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: var(--radius-md);
  padding: 8px 16px;
  font-size: 13px;
  color: var(--text-secondary);
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.15s ease;
  border-color: var(--border-strong);
  box-shadow: var(--shadow-card);
}

.running-tooltip::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 6px solid transparent;
  border-top-color: rgba(255, 255, 255, 0.1);
}

.running-wrapper:hover .running-tooltip {
  opacity: 1;
}

.game-status.running {
  background: rgba(214, 255, 75, 0.2);
  color: var(--accent-green);
}

.locate-btn {
  min-width: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 14px 22px;
  font-size: 18px;
  font-weight: 600;
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-secondary);
}

.locate-btn:hover {
  border-color: rgba(122, 215, 229, 0.42);
  background: rgba(122, 215, 229, 0.1);
  color: var(--accent-cyan);
}

.locate-hint {
  margin-top: 12px;
  font-size: 13px;
  color: var(--text-muted);
  text-align: center;
}

.locate-link {
  color: #8892a0;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
  transition: color 0.2s ease;
}

.locate-link:hover {
  color: var(--accent-cyan);
}

.loading-spinner {
  width: 20px;
  height: 20px;
  border: 2px solid transparent;
  border-top-color: #0a0a0f;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.error-toast {
  position: absolute;
  bottom: 160px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
  background: rgba(38, 16, 20, 0.94);
  border: 1px solid rgba(255, 107, 120, 0.3);
  border-radius: var(--radius-md);
  color: var(--accent-red);
  font-size: 14px;
  max-width: 80%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  backdrop-filter: blur(8px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  border-color: rgba(255, 107, 120, 0.3);
}

.success-toast {
  position: absolute;
  bottom: 160px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 24px;
  background: rgba(24, 35, 12, 0.94);
  border: 1px solid rgba(214, 255, 75, 0.3);
  border-radius: var(--radius-md);
  color: var(--accent-green);
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  backdrop-filter: blur(8px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  border-color: rgba(214, 255, 75, 0.3);
}

.toast-close {
  background: none;
  border: none;
  color: var(--accent-red);
  font-size: 18px;
  cursor: pointer;
  padding: 0 2px;
  line-height: 1;
  opacity: 0.7;
  transition: opacity 0.15s ease;
}

.toast-close:hover {
  opacity: 1;
}

.toast-enter-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.toast-leave-active {
  transition: all 0.2s ease;
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(-50%) translateY(10px);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-10px);
}

@media (max-width: 760px) {
  .game-bottom-section {
    align-items: start;
    flex-wrap: wrap;
    gap: 14px 16px;
    padding: 0 20px 26px;
    grid-template-columns: 64px minmax(0, 1fr);
  }

  .game-icon-large {
    width: 64px;
    height: 64px;
    font-size: 28px;
  }

  .game-info-area {
    flex: 1 1 calc(100% - 84px);
    min-width: 0;
  }

  .game-actions {
    width: 100%;
    align-items: stretch;
    margin-left: 80px;
    grid-column: 1 / -1;
    min-width: 0;
  }

  .game-actions {
    grid-column: 1 / -1;
    width: 100%;
    min-width: 0;
  }

  .playtime-pill { align-self: flex-start; }
  .primary-action-row { width: 100%; }
  .launch-btn,
  .locate-btn,
  .primary-action.install-action {
    width: 100%;
  }

  .game-title {
    font-size: 26px;
  }
}

.badge,
.game-status {
  border-radius: var(--radius-sm);
}

.server-badge,
.detect-badge.custom {
  background: rgba(122, 215, 229, 0.1);
  border-color: rgba(122, 215, 229, 0.22);
  color: var(--accent-cyan);
}

.version-badge,
.runtime-badge {
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-secondary);
}

.game-status.detected,
.game-status.running {
  background: var(--accent-green-dim);
  color: var(--accent-green);
}

.game-status.invalid,
.game-status.failed {
  background: rgba(255, 107, 120, 0.13);
  color: var(--accent-red);
}

.launch-btn,
.locate-btn {
  min-width: 208px;
  min-height: 52px;
  border-radius: var(--radius-md);
}

.launch-btn:hover:not(:disabled):not(.running):not(.launching) {
  background: var(--accent-green-strong);
  box-shadow: 0 10px 28px rgba(214, 255, 75, 0.22);
}

.launch-btn.launching,
.launch-btn.starting {
  background: rgba(255, 184, 107, 0.14);
  color: #ffcf94;
}

.error-toast,
.success-toast {
  bottom: 142px;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-panel);
}
</style>

<style scoped>

.game-page { background: #0e1314; }
.game-background::after { content: ''; position: absolute; inset: 0; z-index: 2; pointer-events: none; opacity: 0.28; background: repeating-linear-gradient(135deg, transparent 0 15px, rgba(216, 194, 122, 0.04) 15px 16px); mix-blend-mode: screen; }
.background-mode-toggle { border-radius: 2px; border-color: rgba(216, 194, 122, 0.34); background: rgba(14, 19, 19, 0.78); color: var(--accent-green); font-family: Consolas, monospace; }
.game-bottom-section { border-top-color: rgba(216, 194, 122, 0.16); }
.game-icon-large { border-radius: 2px; border-color: rgba(216, 194, 122, 0.45); box-shadow: 0 18px 42px rgba(0, 0, 0, 0.42), 0 0 0 4px rgba(216, 194, 122, 0.07); }
.game-info-area { border-radius: 2px; border-color: rgba(216, 194, 122, 0.22); background: linear-gradient(135deg, rgba(20, 27, 26, 0.86), rgba(13, 18, 18, 0.72)); }
.game-info-area::before { color: var(--accent-orange); font-family: Consolas, monospace; content: 'OPERATION  /  CURRENT GAME'; }
.game-title { font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif; letter-spacing: 0.045em; }
.badge { border-radius: 2px; font-family: Consolas, monospace; letter-spacing: 0.5px; }
.playtime-pill { border-radius: 2px; border-color: rgba(143, 183, 166, 0.28); background: rgba(18, 27, 25, 0.84); }
.playtime-pill svg { color: var(--accent-orange); }
.primary-action.install-action, .action-settings { border-radius: 2px; border: 1px solid rgba(216, 194, 122, 0.48); background: var(--accent-green); color: #151817; font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif; }
.primary-action.install-action:hover, .action-settings:hover { background: var(--accent-green-strong); color: #111514; }
.primary-action.launch-btn { border-radius: 2px; }
.primary-action.launch-btn.running { border-color: rgba(143, 183, 166, 0.4); background: rgba(28, 50, 43, 0.78); color: #cae2d4; }
.pid-badge { color: var(--accent-green); background: rgba(216, 194, 122, 0.12); border-color: rgba(216, 194, 122, 0.28); }

</style>

<style scoped>

/* Compact detail view: keep the artwork in charge. */
.game-background::before {
  background: linear-gradient(135deg, rgba(11, 13, 16, 0.36), rgba(11, 13, 16, 0.1) 56%, rgba(11, 13, 16, 0.02)),
    linear-gradient(to top, rgba(11, 13, 16, 0.62), rgba(11, 13, 16, 0.18) 34%, transparent 72%);
}
.game-background.has-bg::before {
  background: linear-gradient(135deg, rgba(11, 13, 16, 0.16), rgba(11, 13, 16, 0.04) 58%, transparent),
    linear-gradient(to top, rgba(11, 13, 16, 0.58), rgba(11, 13, 16, 0.1) 32%, transparent 74%);
}
.game-background::after { opacity: 0.1; }
.background-mode-toggle { top: 16px; right: 16px; padding: 6px 8px; opacity: 0.78; font-size: 10px; }
.game-bottom-section {
  gap: 14px;
  padding: 0 clamp(16px, 4vw, 52px) clamp(14px, 3vh, 28px);
  background: linear-gradient(to top, rgba(7, 11, 16, 0.9), rgba(7, 11, 16, 0.38) 48%, transparent);
  border-top: 0;
}
.game-icon-large { width: 78px; height: 78px; border-radius: 2px; box-shadow: 0 12px 28px rgba(0, 0, 0, 0.34), 0 0 0 3px rgba(216, 194, 122, 0.06); }
.game-icon-img { padding: 7px; }
.game-info-area {
  gap: 6px;
  padding: 10px 14px;
  border: 0;
  background: linear-gradient(90deg, rgba(14, 19, 19, 0.55), rgba(14, 19, 19, 0.18));
  box-shadow: none;
  backdrop-filter: blur(4px);
}
.game-info-area::before { font-size: 9px; letter-spacing: 1.5px; }
.title-line { gap: 8px; }
.game-title { font-size: clamp(22px, 2.5vw, 32px); }
.game-badges { gap: 4px; }
.badge { padding: 3px 7px; font-size: 10px; }
.game-actions { min-width: 252px; gap: 6px; }
.playtime-pill { min-height: 30px; padding: 5px 10px; gap: 6px; background: rgba(18, 27, 25, 0.58); box-shadow: none; }
.playtime-pill svg { width: 16px; height: 16px; }
.playtime-pill strong { font-size: 13px; }
.primary-action { min-height: 44px; }
.primary-action.install-action { padding: 10px 14px; font-size: 14px; }
.action-settings { width: 46px; min-height: 44px; }
.primary-action.launch-btn { font-size: 14px; }

@media (max-width: 760px) {
  .game-bottom-section { grid-template-columns: 62px minmax(0, 1fr); gap: 10px; padding: 0 14px 16px; }
  .game-icon-large { width: 62px; height: 62px; }
  .game-info-area { padding: 8px 10px; }
  .game-actions { grid-column: 1 / -1; min-width: 0; }
}
</style>

<style scoped>
.action-combo { position: relative; flex: 1; min-width: 0; }
.action-combo > .primary-action { width: 100%; padding-right: 68px; border-radius: 999px !important; }
.action-combo > .action-settings { position: absolute; top: 50%; right: 7px; z-index: 2; width: 44px; height: 44px; min-height: 44px; padding: 0; border: 1px solid rgba(216, 194, 122, 0.58); border-radius: 50% !important; background: rgba(28, 34, 33, 0.94) !important; color: var(--accent-green-strong); transform: translateY(-50%); box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28); }
.action-combo > .action-settings:hover { background: rgba(216, 194, 122, 0.18) !important; color: var(--accent-green-strong); transform: translateY(-50%) scale(1.05); }
@media (max-width: 760px) { .action-combo > .action-settings { right: 6px; width: 40px; height: 40px; min-height: 40px; } .action-combo > .primary-action { padding-right: 60px; } }
</style>

<style scoped>
/* Refined install/settings control: one calm surface with a lighter gear control. */
.game-actions { min-width: 270px; max-width: 330px; }
.action-combo { min-height: 46px; }
.action-combo > .primary-action {
  min-height: 46px;
  justify-content: flex-start;
  padding-left: 24px;
  padding-right: 58px;
  border: 1px solid rgba(255, 240, 181, 0.46);
  background: linear-gradient(135deg, rgba(232, 208, 137, 0.98), rgba(202, 173, 94, 0.96));
  color: #171b1a;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.38), 0 8px 22px rgba(0, 0, 0, 0.22);
  transition: transform var(--transition-fast), filter var(--transition-fast), box-shadow var(--transition-fast);
}
.action-combo > .primary-action:hover:not(:disabled) {
  filter: brightness(1.06);
  transform: translateY(-1px);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.46), 0 11px 28px rgba(0, 0, 0, 0.28);
}
.action-combo > .action-settings {
  right: 6px;
  width: 38px;
  height: 38px;
  min-height: 38px;
  border: 1px solid rgba(255, 239, 174, 0.48);
  background: rgba(32, 39, 36, 0.86) !important;
  color: #f1d98d;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.22);
}
.action-combo > .action-settings:hover {
  background: rgba(55, 66, 57, 0.96) !important;
  color: #ffeeb0;
  transform: translateY(-50%) scale(1.04);
}
.action-combo > .primary-action svg { flex: 0 0 auto; }
@media (max-width: 760px) {
  .game-actions { max-width: none; }
  .action-combo > .primary-action { padding-left: 18px; padding-right: 52px; }
  .action-combo > .action-settings { right: 5px; width: 36px; height: 36px; min-height: 36px; }
}
</style>

<style scoped>
/* Let the artwork dominate the detail page. */
.game-actions { min-width: 220px; max-width: 258px; }
.game-bottom-section { background: transparent; border-top: 0; }
.game-info-area {
  padding: 0 8px 4px;
  border: 0;
  background: transparent;
  box-shadow: none;
  backdrop-filter: none;
}
.game-info-area::before { text-shadow: 0 2px 12px rgba(0, 0, 0, 0.72); }
.game-title { text-shadow: 0 3px 18px rgba(0, 0, 0, 0.82); }
.game-badges .badge, .game-status { box-shadow: 0 3px 12px rgba(0, 0, 0, 0.28); }
.action-combo > .action-settings { right: 5px; width: 36px; height: 36px; min-height: 36px; }
.action-combo > .primary-action { min-height: 44px; padding-left: 20px; padding-right: 52px; }
@media (max-width: 760px) {
  .game-actions { min-width: 0; max-width: none; }
  .game-info-area { padding: 0 4px 2px; }
}
</style>

<style scoped>
.game-icon-large {
  border: 0 !important;
  border-color: transparent !important;
  border-radius: 16px !important;
  overflow: hidden;
  box-shadow: 0 12px 26px rgba(0, 0, 0, 0.28);
}
.game-icon-img {
  padding: 0;
  border-radius: inherit;
}
</style>

<style scoped>
/* Keep every status chip on the same visual grid. */
.game-badges {
  align-items: center;
  gap: 6px;
}

.game-badges > .badge,
.game-badges > .game-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 26px;
  min-height: 26px;
  padding: 0 10px;
  border: 1px solid rgba(226, 233, 221, 0.2);
  border-radius: 999px !important;
  font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.2px;
  white-space: nowrap;
  box-shadow: 0 3px 12px rgba(0, 0, 0, 0.2);
}

.game-badges > .server-badge,
.game-badges > .detect-badge.custom {
  border-color: rgba(122, 215, 229, 0.28);
}

.game-badges > .detect-badge.registry,
.game-badges > .game-status.detected,
.game-badges > .game-status.running {
  border-color: rgba(214, 255, 75, 0.28);
}

.game-badges > .detect-badge.scan,
.game-badges > .game-status.detecting,
.game-badges > .game-status.launching {
  border-color: rgba(255, 184, 107, 0.28);
}

.game-badges > .game-status.invalid,
.game-badges > .game-status.failed {
  border-color: rgba(255, 107, 120, 0.3);
}

@media (max-width: 760px) {
  .game-badges > .badge,
  .game-badges > .game-status {
    height: 24px;
    min-height: 24px;
    padding: 0 8px;
    font-size: 10px;
  }
}
</style>

<style scoped>
/* Remove the extra tactical label above the game title. */
.game-info-area::before {
  display: none;
  content: none;
}
</style>

<style scoped>
/* Compact bilingual title: Chinese first, English name aligned to its right. */
.title-line {
  align-items: baseline;
  gap: 10px;
}

.game-title {
  flex: 0 1 auto;
  max-width: 58%;
  font-size: clamp(18px, 2vw, 26px);
  line-height: 1.1;
}

.game-title-en {
  flex: 0 1 auto;
  max-width: 38%;
  overflow: hidden;
  color: rgba(226, 233, 221, 0.62);
  font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif;
  font-size: clamp(10px, 1.05vw, 13px);
  font-weight: 500;
  letter-spacing: 0.08em;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 760px) {
  .title-line {
    gap: 8px;
  }

  .game-title {
    max-width: 60%;
    font-size: 20px;
  }

  .game-title-en {
    max-width: 36%;
    font-size: 10px;
    letter-spacing: 0.04em;
  }
}
</style>

<style scoped>
/* Hover the current avatar to reveal compact same-company game shortcuts. */
.game-icon-switcher {
  position: relative;
  z-index: 16;
  width: 104px;
  height: 104px;
  flex-shrink: 0;
}

.game-icon-switcher > .game-icon-large {
  width: 100%;
  height: 100%;
}

.game-quick-switcher {
  position: absolute;
  bottom: calc(100% + 12px);
  left: 50%;
  z-index: 24;
  display: flex;
  gap: 8px;
  max-width: min(76vw, 420px);
  padding: 8px;
  overflow-x: auto;
  border: 1px solid rgba(216, 194, 122, 0.32);
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(18, 26, 26, 0.96), rgba(10, 15, 17, 0.94));
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.42), 0 0 0 4px rgba(216, 194, 122, 0.05);
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, 8px);
  transition: opacity 0.18s ease, transform 0.18s ease, visibility 0.18s ease;
  visibility: hidden;
}

.game-icon-switcher:hover .game-quick-switcher,
.game-icon-switcher:focus-within .game-quick-switcher {
  opacity: 1;
  pointer-events: auto;
  transform: translate(-50%, 0);
  visibility: visible;
}

.quick-game-btn {
  position: relative;
  flex: 0 0 58px;
  width: 58px;
  height: 58px;
  padding: 0;
  overflow: hidden;
  border: 1px solid rgba(226, 233, 221, 0.2);
  border-radius: 12px !important;
  background: rgba(226, 233, 221, 0.08);
  color: var(--text-primary);
  cursor: pointer;
  box-shadow: 0 5px 14px rgba(0, 0, 0, 0.22);
  transition: border-color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease, filter 0.16s ease;
}

.quick-game-btn:hover,
.quick-game-btn:focus-visible {
  border-color: rgba(216, 194, 122, 0.82);
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.32), 0 0 0 2px rgba(216, 194, 122, 0.12);
  filter: saturate(1.12) brightness(1.08);
  transform: translateY(-3px);
}

.quick-game-icon,
.quick-game-fallback {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.quick-game-fallback {
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, rgba(216, 194, 122, 0.22), rgba(143, 183, 166, 0.16));
  color: var(--accent-green-strong);
  font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif;
  font-size: 22px;
  font-weight: 700;
}

@media (max-width: 760px) {
  .game-icon-switcher {
    width: 64px;
    height: 64px;
  }

  .game-quick-switcher {
    bottom: calc(100% + 10px);
    gap: 6px;
    padding: 6px;
  }

  .quick-game-btn {
    flex-basis: 48px;
    width: 48px;
    height: 48px;
  }
}
</style>

<style scoped>
/* Refine the avatar switcher: a smaller main icon and a vertical, reachable menu. */
.game-icon-switcher {
  width: 78px;
  height: 78px;
}

.game-icon-switcher::before {
  content: '';
  position: absolute;
  right: -28px;
  bottom: 100%;
  left: -28px;
  z-index: 23;
  height: 16px;
  pointer-events: auto;
}

.game-quick-switcher {
  bottom: calc(100% + 1px);
  flex-direction: column;
  gap: 6px;
  max-height: min(66vh, 320px);
  max-width: none;
  padding: 7px;
  overflow-x: hidden;
  overflow-y: auto;
}

.quick-game-btn {
  flex-basis: 54px;
  width: 54px;
  height: 54px;
}

@media (max-width: 760px) {
  .game-icon-switcher {
    width: 60px;
    height: 60px;
  }

  .game-icon-switcher::before {
    right: -22px;
    left: -22px;
    height: 14px;
  }

  .game-quick-switcher {
    bottom: calc(100% + 1px);
    gap: 5px;
    padding: 6px;
  }

  .quick-game-btn {
    flex-basis: 46px;
    width: 46px;
    height: 46px;
  }
}
</style>
