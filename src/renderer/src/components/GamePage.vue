<template>
  <div class="game-page" :style="gamePageStyle">
    <GameBackground
      :image-url="backgroundImageUrl"
      :video-url="backgroundVideoUrl"
      :show-video-bg="showVideoBackground"
      :bg-load-failed="bgLoadFailed"
      :gradient="bg"
      :volume="bgVolume"
      :video-paused="isBackgroundVideoPaused"
      @bg-error="bgLoadFailed = true"
      @video-error="videoLoadFailed = true"
    />

    <div class="background-toolbar-dock" :class="{ 'is-open': showBackgroundSettings, 'is-visible': backgroundToolbarVisible }">
      <GameBackgroundToolbar
        :mode="backgroundMode"
        :has-source="Boolean(currentBackgroundUrl)"
        :is-video="showVideoBackground"
        :is-paused="isBackgroundVideoPaused"
        :settings-open="showBackgroundSettings"
        @mode-change="setBackgroundMode"
        @open-settings="showBackgroundSettings = !showBackgroundSettings"
        @copy-file="copyCurrentBackground"
        @save-as="saveCurrentBackgroundAs"
        @toggle-video="toggleBackgroundVideo"
      />

      <Transition name="background-settings-popover">
        <div v-if="showBackgroundSettings" class="background-settings-popover" @click.stop>
          <GameBackgroundCard />
        </div>
      </Transition>
    </div>

    <div class="game-bottom-section">
      <div class="game-icon-switcher" @click.stop>
        <div v-if="quickSwitchGames.length" class="game-quick-switcher" role="group" aria-label="同厂商游戏快捷切换">
          <button v-for="quickGame in quickSwitchGames" :key="quickGame.id" class="quick-game-btn" type="button" :aria-label="'切换到 ' + quickGame.name" data-tooltip-placement="top" :data-tooltip="quickGame.nameEn ? quickGame.name + ' / ' + quickGame.nameEn : quickGame.name" @click.stop="quickSwitchGame(quickGame)">
            <img v-if="store.gameAssets[quickGame.id]?.iconUrl" :src="store.gameAssets[quickGame.id]?.iconUrl || ''" :alt="quickGame.name" class="quick-game-icon" />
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
          <span v-if="serverLabel" class="badge server-badge">{{ serverLabel }}</span>
          <span class="game-status" :class="statusClass">{{ statusText }}</span>
          <span v-if="detectLabel" class="badge detect-badge" :class="game?.detectedVia || store.detectionMethods[game?.id || '']">{{ detectLabel }}</span>
          <span v-if="versionText" class="badge version-badge">v{{ versionText }}</span>
          <span v-if="runtimeText" class="badge runtime-badge">已运行 {{ runtimeText }}</span>
          <span v-if="showRunningBtn" class="badge pid-badge">PID: {{ runningPid || '获取中…' }}</span>
        </div>
      </div>
      <div class="game-actions">
        <div class="playtime-pill" data-tooltip-placement="top" :data-tooltip="playtimeTooltip">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/>
            <path d="M12 7v5l3 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <strong>{{ totalPlaytimeText }}</strong>
        </div>
        <div class="primary-action-row">
          <div class="action-combo">
            <button v-if="showLaunchBtn" class="primary-action launch-btn" :class="{ launching: isLaunching }" :disabled="isLaunching" @click="handleLaunch">
              <span v-if="isLaunching" class="loading-spinner"></span>
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.14-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14Z"/></svg>
              <span>{{ isLaunching ? '启动中…' : '启动游戏' }}</span>
            </button>
            <button v-else-if="showRunningBtn" class="primary-action launch-btn running" :class="{ killing: isKilling }" :disabled="isKilling" @click="handleKillGame">
              <span class="running-dot"></span>
              <span class="running-text">{{ runtimeText || (runningPid ? '正在运行' : '获取 PID 中') }}</span>
              <span class="kill-text">结束运行</span>
            </button>
            <button v-else class="primary-action install-action" :disabled="isInstalling" @click="handleInstall">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h3l1.5 2h6.5A2.5 2.5 0 0 1 20 9.5v7A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-9Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v5M9.5 12.5h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
              <span>{{ isInstalling ? '下载中…' : installActionLabel }}</span>
            </button>
            <button class="action-settings" data-tooltip-placement="top" data-tooltip="游戏设置" aria-label="游戏设置" @click="showGameSettings = true">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 8.7a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6Z" stroke="currentColor" stroke-width="1.8"/><path d="m19.4 15 .1.1a1.8 1.8 0 0 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3.1 1.3v.2a1.8 1.8 0 0 1-3.6 0v-.2a1.8 1.8 0 0 0-3.1-1.3l-.1.1a1.8 1.8 0 1 1-2.5-2.5l.1-.1A1.8 1.8 0 0 0 3.3 12a1.8 1.8 0 0 0-1.3-3.1h-.2a1.8 1.8 0 0 1 0-3.6H2a1.8 1.8 0 0 0 1.3-3.1l-.1-.1a1.8 1.8 0 1 1 2.5-2.5l.1.1A1.8 1.8 0 0 0 9 3.3a1.8 1.8 0 0 0 3.1-1.3v-.2a1.8 1.8 0 0 1 3.6 0V2a1.8 1.8 0 0 0 3.1 1.3l.1-.1a1.8 1.8 0 1 1 2.5 2.5l-.1.1A1.8 1.8 0 0 0 20.7 9h.2a1.8 1.8 0 0 1 0 3.6h-.2a1.8 1.8 0 0 0-1.3 2.4Z" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
          </div>
        </div>
        <p v-if="!isInstalled && !isLaunching" class="locate-hint">已安装？<span class="locate-link" @click="handleLocate">定位游戏</span></p>
        <div v-if="showRunningBtn" class="running-tooltip">{{ game?.name }} (PID: {{ runningPid || '获取中...' }})</div>
      </div>
    </div>

    <transition name="toast">
      <div v-if="backgroundActionMessage" class="background-action-toast">{{ backgroundActionMessage }}</div>
    </transition>

    <transition name="toast">
      <div v-if="showSuccessToast" class="success-toast">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="#00e676" stroke-width="2"/><path d="M8 12L11 15L16 9" stroke="#00e676" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span>启动成功</span>
      </div>
    </transition>
    <transition name="toast">
      <div v-if="store.launchError" class="error-toast">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="#ff6b6b" stroke-width="2"/><path d="M12 8V13" stroke="#ff6b6b" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16" r="1" fill="#ff6b6b"/></svg>
        <span>{{ store.launchError }}</span>
        <button class="toast-close" @click="store.launchError = null">&times;</button>
      </div>
    </transition>

    <GameSidebar />
    <GameSettingsPanel :show="showGameSettings" :game="game" @close="showGameSettings = false" @locate="handleLocateFromSettings" />
    <InstallPathDialog :show="showInstallDialog" :game="game" :default-path="defaultInstallPath" :required-bytes="installRequiredBytes" @close="showInstallDialog = false" @confirm="handleInstallConfirm" />
    <DownloadFloating :game-name="downloadGameName" :progress="downloadProgress" :is-paused="downloadPaused" :is-active="showDownloadFloating" @pause="handlePauseDownload" @resume="handleResumeDownload" @cancel="handleCancelDownload" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useGameStore } from '../stores/game'
import { useDialogStore } from '../stores/dialog'
import GameBackground from './GameBackground.vue'
import InstallPathDialog from './InstallPathDialog.vue'
import GameSettingsPanel from './GameSettingsPanel.vue'
import GameSidebar from './GameSidebar.vue'
import GameBackgroundToolbar from './GameBackgroundToolbar.vue'
import GameBackgroundCard from './GameBackgroundCard.vue'
import DownloadFloating from './DownloadFloating.vue'
import type { DownloadProgress } from '../types/electron'
import type { GameInfo } from '../types/game'
import type { GameBackgroundConfig } from '../types/background'

const store = useGameStore()
const dialog = useDialogStore()
const game = computed(() => store.currentGame)
const { isLaunching, isRunning, runningPid, launchPhase } = storeToRefs(store)
const showSuccessToast = ref(false)
const now = ref(Date.now())
const totalPlaytimeMs = ref(0)
const isKilling = ref(false)
const isInstalling = ref(false)
const showInstallDialog = ref(false)
const showGameSettings = ref(false)
const customBgFileUrl = ref<string | null>(null)
const defaultInstallPath = ref('')
const installRequiredBytes = ref(0)
const showDownloadFloating = ref(false)
const downloadProgress = ref<DownloadProgress | null>(null)
const downloadPaused = ref(false)
const downloadGameId = ref<string | null>(null)
const downloadGameName = ref('')
const isBackgroundVideoPaused = ref(false)
const showBackgroundSettings = ref(false)
const backgroundToolbarVisible = ref(false)
const backgroundActionMessage = ref('')
const iconLoadFailed = ref(false)
const bgLoadFailed = ref(false)
const videoLoadFailed = ref(false)
let toastTimer: ReturnType<typeof setTimeout> | null = null
let runtimeTimer: ReturnType<typeof setInterval> | null = null
let removeMaintenanceProgressListener: (() => void) | null = null
let backgroundActionTimer: ReturnType<typeof setTimeout> | null = null

function updateBackgroundToolbarVisibility(event: MouseEvent) {
  backgroundToolbarVisible.value = event.clientY >= window.innerHeight - 72
}

onUnmounted(() => {
  if (toastTimer) clearTimeout(toastTimer)
  if (backgroundActionTimer) clearTimeout(backgroundActionTimer)
  if (runtimeTimer) { clearInterval(runtimeTimer); runtimeTimer = null }
  removeMaintenanceProgressListener?.()
  window.removeEventListener('mousemove', updateBackgroundToolbarVisibility)
})

const backgroundConfig = computed<GameBackgroundConfig | null>(() => {
  if (!game.value?.id) return null
  return store.getBackgroundConfig(game.value.id)
})

const assets = computed(() => game.value?.id ? store.gameAssets[game.value.id] : null)
const bg = computed(() => assets.value?.background || 'linear-gradient(135deg, #1a0a00 0%, #2d1810 50%, #0a0a0f 100%)')

const isVideoFileName = (fileName: string | null | undefined): boolean =>
  !!fileName && /\.(mp4|mkv|webm)$/i.test(fileName)

const customBackgroundIsVideo = computed(() =>
  isVideoFileName(backgroundConfig.value?.customBgFile)
)

const backgroundImageUrl = computed(() => {
  const cfg = backgroundConfig.value
  if (cfg?.bgType === 'custom' && customBgFileUrl.value && !customBackgroundIsVideo.value) {
    return customBgFileUrl.value
  }
  return assets.value?.backgroundUrl || null
})

const backgroundVideoUrl = computed(() => {
  const cfg = backgroundConfig.value
  if (cfg?.bgType === 'custom' && customBgFileUrl.value && customBackgroundIsVideo.value) {
    return customBgFileUrl.value
  }
  return assets.value?.backgroundVideoUrl || null
})

const bgVolume = computed(() => backgroundConfig.value?.bgVolume ?? 0)

const showVideoBackground = computed(() => {
  const cfg = backgroundConfig.value
  if (cfg?.bgType === 'static') return false
  if (cfg?.bgType === 'custom') return customBackgroundIsVideo.value && !!backgroundVideoUrl.value
  if (!backgroundVideoUrl.value) return false
  if (cfg?.bgType === 'video') return true
  return store.useDynamicBackgrounds && !videoLoadFailed.value
})

const currentBackgroundUrl = computed(() =>
  showVideoBackground.value ? backgroundVideoUrl.value : backgroundImageUrl.value
)

const backgroundMode = computed<'dynamic' | 'static'>(() => {
  const cfg = backgroundConfig.value
  if (cfg?.bgType === 'video') return 'dynamic'
  if (cfg?.bgType === 'static') return 'static'
  return showVideoBackground.value ? 'dynamic' : 'static'
})
const iconUrl = computed(() => assets.value?.iconUrl || null)
const iconStyle = computed(() => ({ background: bg.value, backgroundColor: 'transparent' }))
const defaultMonetTheme = {
  accent: 'var(--accent-green)',
  accentStrong: 'var(--accent-green-strong)',
  accentSoft: 'var(--accent-green-dim)',
  accentGlow: 'color-mix(in srgb, var(--accent-green) 28%, transparent)',
  border: 'var(--border-color)',
  surface: 'var(--surface-glass)',
  surfaceStrong: 'var(--bg-elevated)',
  textOnAccent: 'var(--bg-primary)'
}

type MonetTheme = typeof defaultMonetTheme
const monetTheme = ref<MonetTheme>({ ...defaultMonetTheme })
const monetThemeCache = new Map<string, MonetTheme>()
let monetRequestId = 0

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function rgbToHsl(red: number, green: number, blue: number): { h: number; s: number; l: number } {
  const r = red / 255
  const g = green / 255
  const b = blue / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const lightness = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l: lightness }

  const delta = max - min
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)
  let hue = 0
  if (max === r) hue = ((g - b) / delta + (g < b ? 6 : 0)) / 6
  else if (max === g) hue = ((b - r) / delta + 2) / 6
  else hue = ((r - g) / delta + 4) / 6
  return { h: hue, s: saturation, l: lightness }
}

function hslColor(hue: number, saturation: number, lightness: number, alpha = 1): string {
  return alpha >= 1
    ? `hsl(${hue}, ${saturation}%, ${lightness}%)`
    : `hsla(${hue}, ${saturation}%, ${lightness}%, ${alpha})`
}

async function extractMonetTheme(imageUrl: string | null): Promise<void> {
  const requestId = ++monetRequestId
  if (!imageUrl) {
    monetTheme.value = { ...defaultMonetTheme }
    return
  }

  const cachedTheme = monetThemeCache.get(imageUrl)
  if (cachedTheme) {
    monetTheme.value = { ...cachedTheme }
    return
  }

  await new Promise<void>((resolve) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => {
      if (requestId !== monetRequestId) return resolve()
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 48
        canvas.height = 48
        const context = canvas.getContext('2d', { willReadFrequently: true })
        if (!context) throw new Error('Canvas context unavailable')
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
        let red = 0
        let green = 0
        let blue = 0
        let weightTotal = 0

        for (let index = 0; index < pixels.length; index += 4) {
          const alpha = pixels[index + 3] / 255
          if (alpha < 0.55) continue
          const pixelRed = pixels[index]
          const pixelGreen = pixels[index + 1]
          const pixelBlue = pixels[index + 2]
          const max = Math.max(pixelRed, pixelGreen, pixelBlue) / 255
          const min = Math.min(pixelRed, pixelGreen, pixelBlue) / 255
          const lightness = (max + min) / 2
          if (lightness < 0.08 || lightness > 0.96) continue
          const saturation = max === min ? 0 : (max - min) / (1 - Math.abs(2 * lightness - 1))
          const weight = (0.2 + saturation) * (1 - Math.abs(lightness - 0.52) * 0.7)
          red += pixelRed * weight
          green += pixelGreen * weight
          blue += pixelBlue * weight
          weightTotal += weight
        }

        if (!weightTotal) throw new Error('No usable pixels')
        const palette = rgbToHsl(red / weightTotal, green / weightTotal, blue / weightTotal)
        const hue = Math.round(palette.h * 360)
        // Keep the extracted Monet accent in a light, airy range so it reads as a soft highlight over the artwork.
        const saturation = Math.round(clamp(palette.s * 100 + 10, 38, 72))
        const accentLightness = Math.round(clamp(palette.l * 100 + 20, 58, 72))
        const strongLightness = Math.round(clamp(accentLightness + 8, 68, 84))
        const nextTheme: MonetTheme = {
          accent: hslColor(hue, saturation, accentLightness),
          accentStrong: hslColor(hue, clamp(saturation + 6, 44, 80), strongLightness),
          accentSoft: hslColor(hue, clamp(saturation - 4, 34, 72), 62, 0.22),
          accentGlow: hslColor(hue, saturation, 66, 0.24),
          border: hslColor(hue, clamp(saturation + 6, 42, 82), 82, 0.42),
          surface: hslColor(hue, 22, 18, 0.64),
          surfaceStrong: hslColor(hue, 26, 22, 0.78),
          textOnAccent: '#171b1a'
        }
        monetThemeCache.set(imageUrl, nextTheme)
        monetTheme.value = { ...nextTheme }
      } catch {
        monetTheme.value = { ...defaultMonetTheme }
      }
      resolve()
    }
    image.onerror = () => {
      if (requestId === monetRequestId) monetTheme.value = { ...defaultMonetTheme }
      resolve()
    }
    image.src = imageUrl
  })
}

const gamePageStyle = computed<Record<string, string>>(() => ({
  '--monet-accent': monetTheme.value.accent,
  '--monet-accent-strong': monetTheme.value.accentStrong,
  '--monet-accent-soft': monetTheme.value.accentSoft,
  '--monet-accent-glow': monetTheme.value.accentGlow,
  '--monet-border': monetTheme.value.border,
  '--monet-surface': monetTheme.value.surface,
  '--monet-surface-strong': monetTheme.value.surfaceStrong,
  '--monet-text-on-accent': monetTheme.value.textOnAccent
}))

watch(() => backgroundImageUrl.value, (url) => {
  void extractMonetTheme(url)
}, { immediate: true })

const quickSwitchGames = computed(() => {
  const currentId = game.value?.id
  return (store.currentCompany?.games || []).filter((item: GameInfo) => item.id !== currentId)
})

const serverLabel = computed(() => store.getServerLabel(game.value?.server || (game.value?.id ? store.gameServers[game.value.id] : null)))
const detectLabel = computed(() => store.getDetectMethodLabel(game.value?.detectedVia || (game.value?.id ? store.detectionMethods[game.value.id] : null)))
const versionText = computed(() => game.value?.version || (game.value?.id ? store.gameVersions[game.value.id] : null))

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

const isInstalled = computed(() => !!game.value?.exePath && !store.invalidPaths[game.value.id])
const showLaunchBtn = computed(() => isInstalled.value && !isRunning.value)
const showRunningBtn = computed(() => isInstalled.value && isRunning.value)

const installActionLabel = computed(() => {
  if (game.value?.exePath) return '\u91cd\u65b0\u5b9a\u4f4d'
  return game.value?.company === 'miHoYo' ? '\u5b89\u88c5\u6e38\u620f' : '定位游戏'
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
  return hours > 0 ? `${hours}\u5c0f\u65f6 ${String(minutes).padStart(2, '0')}\u5206` : `${minutes}\u5206${String(seconds).padStart(2, '0')}\u79d2`
})

async function loadPlaytime() {
  const gameId = game.value?.id
  if (!gameId) { totalPlaytimeMs.value = 0; return }
  try {
    const summary = await window.api.getPlaytimeSummary(gameId)
    if (game.value?.id === gameId) totalPlaytimeMs.value = summary.totalMs
  } catch { totalPlaytimeMs.value = 0 }
}

async function preloadQuickSwitchAssets() {
  await Promise.all(quickSwitchGames.value.map((quickGame: GameInfo) => store.loadGameAssets(quickGame.id)))
}

async function quickSwitchGame(nextGame: GameInfo) {
  await store.selectGame(nextGame)
}

async function setBackgroundMode(mode: 'dynamic' | 'static') {
  const gameId = game.value?.id
  if (!gameId) return
  isBackgroundVideoPaused.value = false
  await store.setBackgroundConfig(gameId, { bgType: mode === 'dynamic' ? 'video' : 'static' })
}

function showBackgroundActionMessage(message: string) {
  backgroundActionMessage.value = message
  if (backgroundActionTimer) clearTimeout(backgroundActionTimer)
  backgroundActionTimer = setTimeout(() => {
    backgroundActionMessage.value = ''
    backgroundActionTimer = null
  }, 1800)
}

async function copyCurrentBackground() {
  const sourceUrl = currentBackgroundUrl.value
  if (!sourceUrl) return
  const success = await window.api.copyBackgroundFile(sourceUrl)
  showBackgroundActionMessage(success ? '\u80cc\u666f\u6587\u4ef6\u5df2\u590d\u5236' : '\u590d\u5236\u80cc\u666f\u6587\u4ef6\u5931\u8d25')
}

async function saveCurrentBackgroundAs() {
  const sourceUrl = currentBackgroundUrl.value
  if (!sourceUrl) return
  const success = await window.api.saveBackgroundFile(sourceUrl)
  if (success) showBackgroundActionMessage('\u80cc\u666f\u6587\u4ef6\u5df2\u53e6\u5b58\u4e3a')
}

function toggleBackgroundVideo() {
  if (!showVideoBackground.value) return
  isBackgroundVideoPaused.value = !isBackgroundVideoPaused.value
}


watch(() => game.value?.id, () => {
  iconLoadFailed.value = false; bgLoadFailed.value = false; videoLoadFailed.value = false
  void loadPlaytime(); void preloadQuickSwitchAssets()
  isBackgroundVideoPaused.value = false
  showBackgroundSettings.value = false
  if (game.value) void store.detectGameDetails(game.value)
}, { immediate: true })

watch(() => backgroundConfig.value?.customBgFile, async (file) => {
  if (file) {
    try { customBgFileUrl.value = await window.api.getBackgroundFileUrl(file) }
    catch { customBgFileUrl.value = null }
  } else {
    customBgFileUrl.value = null
  }
}, { immediate: true })

watch(backgroundVideoUrl, () => {
  isBackgroundVideoPaused.value = false
})

watch(isRunning, (running) => {
  if (running && !runtimeTimer) {
    runtimeTimer = setInterval(() => { now.value = Date.now() }, 1000)
  } else if (!running && runtimeTimer) {
    clearInterval(runtimeTimer); runtimeTimer = null
  }
}, { immediate: true })

onMounted(() => {
  window.addEventListener('mousemove', updateBackgroundToolbarVisibility, { passive: true })
  removeMaintenanceProgressListener = window.api.onGameMaintenanceProgress(({ gameId, progress }) => {
    if (downloadGameId.value !== gameId) return
    downloadProgress.value = progress
    if (progress.phase === 'done') downloadPaused.value = false
  })
})

async function handleLaunch() {
  const ok = await store.launchGame()
  if (ok) { showSuccessToast.value = true; toastTimer = setTimeout(() => { showSuccessToast.value = false }, 2500) }
}

async function handleInstall() {
  if (!game.value?.id) return
  if (game.value.company !== 'miHoYo') { await handleLocate(); return }
  store.launchError = null; defaultInstallPath.value = store.downloadPath || ''; installRequiredBytes.value = 0
  try {
    const info = await window.api.checkGameUpdate(game.value.id)
    if (info.error) { store.launchError = info.error; return }
    installRequiredBytes.value = info.downloadSize || 0
  } catch {}
  showInstallDialog.value = true
}

async function handleInstallConfirm(path: string) {
  if (!game.value?.id) return
  showInstallDialog.value = false; isInstalling.value = true; store.launchError = null
  store.downloadPath = path
  void store.saveSettings()
  try {
    downloadGameId.value = game.value.id; downloadGameName.value = game.value.name
    downloadProgress.value = null; downloadPaused.value = false; showDownloadFloating.value = true
    const result = await window.api.installGame(game.value.id, game.value.server || store.gameServers[game.value.id] || null, path)
    if (!result.success) {
      showDownloadFloating.value = false; downloadProgress.value = null; downloadPaused.value = false
      downloadGameId.value = null; downloadGameName.value = ''; store.launchError = result.message || '\u5b89\u88c5\u6e38\u620f\u5931\u8d25'
      return
    }
    if (result.gamePath) await store.setGamePath(game.value.id, result.gamePath)
    showDownloadFloating.value = false; downloadProgress.value = null; downloadGameId.value = null; downloadGameName.value = ''
    showSuccessToast.value = true
    if (toastTimer) clearTimeout(toastTimer)
  if (backgroundActionTimer) clearTimeout(backgroundActionTimer)
    toastTimer = setTimeout(() => { showSuccessToast.value = false }, 2500)
  } catch (error) {
    showDownloadFloating.value = false; downloadProgress.value = null; downloadPaused.value = false
    downloadGameId.value = null; downloadGameName.value = ''; store.launchError = `\u5b89\u88c5\u5931\u8d25\uff1a${String(error)}`
  } finally { isInstalling.value = false }
}

async function handlePauseDownload() { if (await window.api.pauseDownload()) downloadPaused.value = true }
async function handleResumeDownload() { if (await window.api.resumeDownload()) downloadPaused.value = false }
async function handleCancelDownload() { if (await window.api.cancelDownload()) { showDownloadFloating.value = false; downloadProgress.value = null; downloadPaused.value = false; downloadGameId.value = null; downloadGameName.value = '' } }

async function handleLocateFromSettings() { showGameSettings.value = false; await handleLocate() }
async function handleLocate() { if (!game.value?.id) return; await store.locateGame(game.value.id) }

async function handleKillGame() {
  if (!game.value?.id || isKilling.value) return
  const confirmed = await dialog.confirm(`\u786e\u5b9a\u8981\u7ed3\u675f ${game.value.name} \u5417\uff1f\n\u672a\u4fdd\u5b58\u7684\u8fdb\u5ea6\u53ef\u80fd\u4f1a\u4e22\u5931\u3002`)
  if (!confirmed) return
  isKilling.value = true; await store.killGame(); isKilling.value = false
}

</script>

<style scoped>
.game-page {
  width: 100%; height: 100%; position: relative; display: flex; flex-direction: column;
  justify-content: flex-end; background: var(--bg-primary); overflow: hidden;
}

.background-toolbar-dock {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 11;
  width: auto;
  height: 58px;
  pointer-events: none;
}

.background-toolbar-dock.is-visible :deep(.background-toolbar),
.background-toolbar-dock.is-open :deep(.background-toolbar),
.background-toolbar-dock:focus-within :deep(.background-toolbar) {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translate(-50%, 0);
}

.background-settings-popover {
  position: absolute;
  left: 50%;
  bottom: calc(100% - 2px);
  z-index: 23;
  width: min(360px, calc(100vw - 28px));
  max-height: min(420px, calc(100vh - 180px));
  overflow: auto;
  padding: 10px 14px 12px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 14px;
  background: rgba(8, 12, 16, 0.76);
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.34);
  transform: translateX(-50%);
  pointer-events: auto;
  backdrop-filter: blur(12px) saturate(118%);
  -webkit-backdrop-filter: blur(12px) saturate(118%);
}

.background-settings-popover::-webkit-scrollbar { width: 4px; }
.background-settings-popover::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.16); border-radius: 999px; }

.background-settings-popover-enter-active,
.background-settings-popover-leave-active { transition: opacity 160ms ease, transform 160ms ease; }
.background-settings-popover-enter-from,
.background-settings-popover-leave-to { opacity: 0; transform: translate(-50%, 6px); }

.background-action-toast { position: absolute; left: 50%; bottom: clamp(78px, 11vh, 104px); z-index: 25; padding: 7px 12px; border: 1px solid color-mix(in srgb, var(--monet-accent, var(--accent-green)) 36%, transparent); border-radius: 10px; background: rgba(7, 10, 14, 0.58); color: var(--text-primary); font-size: 11px; transform: translateX(-50%); backdrop-filter: blur(7px); -webkit-backdrop-filter: blur(7px); }

.game-bottom-section {
  position: relative; z-index: 10;
  display: grid; align-items: end; gap: clamp(16px, 2.2vw, 28px);
  padding: 0 clamp(18px, 5vw, 64px) clamp(24px, 5vh, 48px);
  width: 100%;
  background: transparent;
  grid-template-columns: auto minmax(0, 1fr) auto;
}

.game-icon-switcher {
  position: relative; z-index: 16; width: 78px; height: 78px; flex-shrink: 0;
}
.game-icon-switcher::before {
  content: ''; position: absolute; right: -28px; bottom: 100%; left: -28px;
  z-index: 23; height: 16px; pointer-events: auto;
}
.game-icon-switcher::after {
  background: var(--monet-accent);
  box-shadow: 0 0 18px var(--monet-accent-glow);
}
.game-icon-switcher > .game-icon-large { width: 100%; height: 100%; }

.game-quick-switcher {
  position: absolute; bottom: calc(100% + 1px); left: 50%; z-index: 24;
  display: flex; flex-direction: column; gap: 6px;
  max-height: min(66vh, 320px); max-width: none; padding: 7px;
  overflow-x: hidden; overflow-y: auto;
  border: 1px solid rgba(216, 194, 122, 0.32); border-radius: 14px;
  background: linear-gradient(135deg, rgba(18, 26, 26, 0.96), rgba(10, 15, 17, 0.94));
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.42), 0 0 0 4px rgba(216, 194, 122, 0.05);
  opacity: 0; pointer-events: none; transform: translate(-50%, 8px);
  transition: opacity 0.18s ease, transform 0.18s ease, visibility 0.18s ease;
  visibility: hidden;
}
.game-icon-switcher:hover .game-quick-switcher,
.game-icon-switcher:focus-within .game-quick-switcher {
  opacity: 1; pointer-events: auto; transform: translate(-50%, 0); visibility: visible;
}

.quick-game-btn {
  flex-basis: 54px; width: 54px; height: 54px; padding: 0; overflow: hidden;
  border: 1px solid rgba(226, 233, 221, 0.2); border-radius: 12px;
  background: rgba(226, 233, 221, 0.08); color: var(--text-primary); cursor: pointer;
  box-shadow: 0 5px 14px rgba(0, 0, 0, 0.22);
  transition: border-color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
}
.quick-game-btn:hover, .quick-game-btn:focus-visible {
  border-color: var(--monet-border, rgba(216, 194, 122, 0.82));
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.32), 0 0 0 2px var(--monet-accent-soft, rgba(216, 194, 122, 0.12));
  filter: saturate(1.12) brightness(1.08); transform: translateY(-3px);
}
.quick-game-icon, .quick-game-fallback { display: block; width: 100%; height: 100%; object-fit: cover; }
.quick-game-fallback {
  display: grid; place-items: center;
  background: linear-gradient(135deg, rgba(216, 194, 122, 0.22), rgba(143, 183, 166, 0.16));
  color: var(--accent-green-strong); font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif;
  font-size: 22px; font-weight: 700;
}

.game-icon-large {
  width: 78px; height: 78px; border-radius: 16px; overflow: hidden;
  border: 0; background-color: rgba(17, 22, 27, 0.74);
  display: flex; align-items: center; justify-content: center;
  font-size: 36px; font-weight: 700; color: var(--text-primary); flex-shrink: 0;
  box-shadow: 0 12px 26px rgba(0, 0, 0, 0.28);
}
.game-icon-large span { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
.game-icon-img { width: 100%; height: 100%; object-fit: contain; box-sizing: border-box; }

.game-info-area {
  position: relative;
  isolation: isolate;
  flex: 1; display: flex; flex-direction: column; gap: 10px; min-width: 0;
  padding: 0 8px 4px; border: 0; border-radius: 0;
  background: transparent; box-shadow: none; backdrop-filter: none;
  border-color: var(--monet-border);
}

/* Protect only the metadata block from bright artwork; the rest of the background stays untouched. */
.game-info-area::before {
  content: '';
  position: absolute;
  inset: -18px -34px -18px -28px;
  z-index: 0;
  pointer-events: none;
  border-radius: 30px;
  background: radial-gradient(
    ellipse 72% 92% at 34% 52%,
    rgba(5, 9, 14, 0.58) 0%,
    rgba(5, 9, 14, 0.28) 48%,
    transparent 80%
  );
  filter: blur(12px);
}

.game-info-area > * {
  position: relative;
  z-index: 1;
}

.title-line { display: flex; align-items: baseline; gap: 10px; min-width: 0; }

.game-title {
  flex: 0 1 auto; max-width: 58%;
  font-size: clamp(18px, 2vw, 26px); font-weight: 700; line-height: 1.1;
  color: var(--text-primary); margin: 0;
  text-shadow: 0 3px 18px rgba(0, 0, 0, 0.82);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif; letter-spacing: 0.045em;
}

.game-title-en {
  flex: 0 1 auto; max-width: 38%; overflow: hidden;
  color: rgba(226, 233, 221, 0.62); font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif;
  font-size: clamp(10px, 1.05vw, 13px); font-weight: 500;
  letter-spacing: 0.08em; line-height: 1.2;
  text-overflow: ellipsis; white-space: nowrap;
  text-shadow: 0 2px 7px rgba(0, 0, 0, 0.82);
}

.game-badges { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.game-badges > .badge, .game-badges > .game-status {
  display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box;
  height: 26px; min-height: 26px; padding: 0 10px;
  border: 1px solid rgba(226, 233, 221, 0.2); border-radius: 999px;
  font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif;
  font-size: 11px; font-weight: 600; line-height: 1; letter-spacing: 0.2px;
  white-space: nowrap; box-shadow: 0 3px 12px rgba(0, 0, 0, 0.2);
}

.badge { font-size: 11px; padding: 4px 9px; border-radius: 999px; display: inline-block; }
.server-badge { background: rgba(122, 215, 229, 0.15); color: var(--accent-cyan); border: 1px solid rgba(122, 215, 229, 0.2); }
.detect-badge.registry { background: var(--monet-accent-soft, var(--accent-green-dim)); color: var(--monet-accent-strong, var(--accent-green)); border-color: var(--monet-border); }
.detect-badge.scan { background: rgba(255, 184, 107, 0.1); color: #ffcf94; border: 1px solid rgba(255, 184, 107, 0.2); }
.detect-badge.custom { border-color: color-mix(in srgb, var(--monet-border) 72%, var(--accent-cyan)); background: rgba(122, 215, 229, 0.15); color: var(--accent-cyan); }
.version-badge { background: rgba(255, 255, 255, 0.08); color: #9ca3af; border: 1px solid rgba(255, 255, 255, 0.1); }
.runtime-badge { background: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.72); }
.pid-badge { background: rgba(122, 215, 229, 0.12); color: var(--accent-cyan); font-variant-numeric: tabular-nums; }

.game-status {
  font-size: 12px; padding: 5px 10px; border-radius: 20px;
  background: rgba(255, 255, 255, 0.08); color: var(--text-tertiary); display: inline-block;
}
.game-status.detected { background: var(--monet-accent-soft, var(--accent-green-dim)); color: var(--monet-accent-strong, var(--accent-green)); border-color: var(--monet-border); }
.game-status.invalid { background: rgba(255, 107, 120, 0.15); color: var(--accent-red); }
.game-status.failed { background: rgba(255, 107, 120, 0.18); color: var(--accent-red); }
.game-status.detecting, .game-status.launching { background: rgba(255, 184, 107, 0.12); color: #ffcf94; }
.game-status.running { background: var(--monet-accent-soft, rgba(214, 255, 75, 0.2)); color: var(--monet-accent-strong, var(--accent-green)); border-color: var(--monet-border); }

.game-actions {
  min-width: 220px; max-width: 258px; display: flex; flex-direction: column; align-items: stretch; gap: 8px;
}

.playtime-pill {
  align-self: flex-end; display: inline-flex; align-items: center; gap: 9px;
  min-height: 32px; padding: 6px 11px;
  border: 1px solid var(--monet-border, rgba(255, 255, 255, 0.16)); border-radius: 999px;
  background: var(--monet-surface, rgba(18, 27, 25, 0.68));
  color: var(--text-primary, rgba(244, 247, 248, 0.9));
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.22); backdrop-filter: blur(8px);
}
.playtime-pill svg { color: var(--accent-cyan); }
.playtime-pill strong { font-size: 16px; font-weight: 700; letter-spacing: 0.2px; }

.primary-action-row { display: flex; align-items: stretch; justify-content: flex-end; gap: 8px; }

.action-combo { position: relative; flex: 1; min-width: 0; }
.action-combo > .primary-action {
  width: 100%; min-height: 44px; justify-content: flex-start;
  padding-left: 24px; padding-right: 58px;
  border: 1px solid var(--monet-border, rgba(255, 240, 181, 0.46)); border-radius: 999px;
  background: linear-gradient(135deg,
    color-mix(in srgb, var(--monet-accent-strong, #e8d089) 78%, transparent),
    color-mix(in srgb, var(--monet-accent, #caad5e) 62%, transparent));
  color: var(--monet-text-on-accent, #171b1a);
  font-size: 14px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.36), 0 8px 22px var(--monet-accent-glow, rgba(0,0,0,0.22));
  backdrop-filter: blur(14px) saturate(1.16);
  -webkit-backdrop-filter: blur(14px) saturate(1.16);
  transition: transform var(--transition-fast), filter var(--transition-fast), box-shadow var(--transition-fast);
}
.action-combo > .primary-action:hover:not(:disabled) {
  background: linear-gradient(135deg,
    color-mix(in srgb, var(--monet-accent-strong, #f3dd9d) 88%, transparent),
    color-mix(in srgb, var(--monet-accent, #d8bc6f) 74%, transparent));
  backdrop-filter: blur(16px) saturate(1.22);
  -webkit-backdrop-filter: blur(16px) saturate(1.22);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.44), 0 11px 28px var(--monet-accent-glow);
  color: var(--monet-text-on-accent, #121817);
}
.action-combo > .action-settings {
  position: absolute; top: 50%; right: 6px; z-index: 2;
  width: 38px; height: 38px; min-height: 38px; padding: 0;
  border: 1px solid var(--monet-border, rgba(255, 239, 174, 0.48)); border-radius: 50%;
  background: var(--monet-surface-strong, rgba(32, 39, 36, 0.86));
  color: var(--monet-accent-strong, #f1d98d);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.22);
  transform: translateY(-50%);
  display: inline-flex; align-items: center; justify-content: center;
  cursor: pointer; transition: transform var(--transition-fast), background var(--transition-fast);
}
.action-combo > .action-settings:hover {
  background: var(--monet-accent-soft, rgba(55, 66, 57, 0.96));
  color: var(--monet-accent-strong, #ffeeb0);
  transform: translateY(-50%) scale(1.04);
}
.action-combo > .primary-action svg { flex: 0 0 auto; }

.primary-action { flex: 1; min-width: 0; min-height: 44px; }
.primary-action.launch-btn { font-size: 14px; border-radius: 14px; }
.primary-action.install-action {
  display: flex; align-items: center; justify-content: center; gap: 10px;
  padding: 10px 16px; border: 0;
  background: rgba(224, 228, 242, 0.78); color: #111721; cursor: pointer;
  font-size: 17px; font-weight: 700;
  transition: transform var(--transition-fast), background var(--transition-fast), color var(--transition-fast);
}
.primary-action.install-action:hover { background: #f1f3fb; transform: translateY(-1px); }

.launch-btn {
  min-width: 208px; min-height: 52px; justify-content: center;
  padding: 14px 22px; font-size: 18px; font-weight: 600;
  border: none; border-radius: var(--radius-md); cursor: pointer;
  transition: all var(--transition-slow, 0.3s cubic-bezier(0.4, 0, 0.2, 1));
  background: var(--accent-green); color: var(--bg-primary);
  display: flex; align-items: center; gap: var(--space-md, 12px);
  box-shadow: 0 8px 24px rgba(214, 255, 75, 0.14);
}
.launch-btn:hover:not(:disabled):not(.running):not(.launching) {
  transform: translateY(-2px); box-shadow: 0 8px 24px rgba(214, 255, 75, 0.24);
}
.launch-btn.disabled { background: rgba(255, 255, 255, 0.1); color: #8892a0; cursor: not-allowed; }
.launch-btn.launching { background: rgba(214, 255, 75, 0.3); cursor: wait; }
.launch-btn.starting { background: rgba(255, 193, 7, 0.12); color: #ffc107; cursor: default; gap: 10px; }

.launch-btn.running {
  background: rgba(214, 255, 75, 0.1); color: var(--accent-green); cursor: pointer;
  gap: 8px; position: relative; border: 1px solid rgba(214, 255, 75, 0.26);
  border-color: var(--monet-border);
}
.launch-btn.running .kill-text { display: none; }
.launch-btn.running:hover {
  background: rgba(255, 107, 120, 0.13); color: var(--accent-red);
  gap: 8px; border-color: rgba(255, 107, 120, 0.34);
}
.launch-btn.running:hover .running-dot, .launch-btn.running:hover .running-text { display: none; }
.launch-btn.running:hover .kill-text { display: inline; }
.launch-btn.running.killing { background: rgba(255, 107, 120, 0.2); color: var(--accent-red); cursor: wait; opacity: 0.6; border-color: rgba(255, 107, 120, 0.42); }

.locate-hint { display: inline-flex; align-items: center; justify-content: center; align-self: center; gap: 6px; min-height: 26px; margin: 12px auto 0; padding: 0 10px; border: 1px solid color-mix(in srgb, var(--monet-border, var(--border-color)) 72%, rgba(226, 233, 221, 0.2)); border-radius: 999px; background: rgba(10, 16, 22, 0.72); color: rgba(226, 233, 221, 0.72); font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif; font-size: 11px; font-weight: 600; line-height: 1; letter-spacing: 0.2px; text-align: center; white-space: nowrap; box-shadow: 0 3px 12px rgba(0, 0, 0, 0.18); text-shadow: 0 1px 4px rgba(0, 0, 0, 0.72); }
.locate-link { color: var(--monet-accent-strong, #cbd3df); cursor: pointer; text-decoration: none; transition: color 0.2s ease, filter 0.2s ease; }
.locate-link:hover { color: var(--monet-accent-strong, var(--accent-cyan)); filter: brightness(1.18); }

.running-tooltip {
  position: absolute; bottom: calc(100% + 12px); left: 50%; transform: translateX(-50%);
  background: rgba(17, 22, 27, 0.96); border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: var(--radius-md); padding: 8px 16px; font-size: 13px;
  color: var(--text-secondary); white-space: nowrap; pointer-events: none;
  opacity: 0; transition: opacity 0.15s ease;
  box-shadow: var(--shadow-card);
}

.loading-spinner {
  width: 20px; height: 20px; border: 2px solid transparent; border-top-color: #0a0a0f;
  border-radius: 50%; animation: spin 1s linear infinite;
}
.running-dot {
  width: 8px; height: 8px; border-radius: 50%; background: var(--accent-green);
  animation: pulse-dot 1.5s ease-in-out infinite;
}

@keyframes spin { to { transform: rotate(360deg); } }
@keyframes pulse-dot {
  0%, 100% { opacity: 1; box-shadow: 0 0 0 0 rgba(214, 255, 75, 0.4); }
  50% { opacity: 0.6; box-shadow: 0 0 0 6px rgba(214, 255, 75, 0); }
}

.error-toast, .success-toast {
  position: absolute; bottom: 142px; left: 50%; transform: translateX(-50%);
  z-index: 100; display: flex; align-items: center; gap: 10px;
  padding: 12px 20px; border-radius: var(--radius-md);
  font-size: 14px; max-width: 80%; white-space: nowrap;
  overflow: hidden; text-overflow: ellipsis;
  backdrop-filter: blur(8px); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
}
.error-toast { background: rgba(38, 16, 20, 0.94); border: 1px solid rgba(255, 107, 120, 0.3); color: var(--accent-red); }
.success-toast { background: rgba(24, 35, 12, 0.94); border: 1px solid rgba(214, 255, 75, 0.3); color: var(--accent-green); font-size: 15px; font-weight: 600; }
.toast-close { background: none; border: none; color: var(--accent-red); font-size: 18px; cursor: pointer; padding: 0 2px; line-height: 1; opacity: 0.7; transition: opacity 0.15s ease; }
.toast-close:hover { opacity: 1; }

.toast-enter-active { transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); }
.toast-leave-active { transition: all 0.2s ease; }
.toast-enter-from { opacity: 0; transform: translateX(-50%) translateY(10px); }
.toast-leave-to { opacity: 0; transform: translateX(-50%) translateY(-10px); }

@media (max-width: 760px) {
.game-bottom-section { grid-template-columns: 62px minmax(0, 1fr); gap: 10px; padding: 0 14px 16px; }
  .game-icon-switcher { width: 60px; height: 60px; }
  .game-icon-switcher::before { right: -22px; left: -22px; height: 14px; }
  .game-icon-large { width: 62px; height: 62px; }
  .game-info-area { flex: 1 1 calc(100% - 84px); min-width: 0; padding: 8px 10px; }
  .game-actions { grid-column: 1 / -1; min-width: 0; max-width: none; }
  .playtime-pill { align-self: flex-start; }
  .primary-action-row { width: 100%; }
  .action-combo > .primary-action { padding-left: 18px; padding-right: 52px; }
  .action-combo > .action-settings { right: 5px; width: 36px; height: 36px; min-height: 36px; }
  .game-title { max-width: 60%; font-size: 20px; }
  .game-title-en { max-width: 36%; font-size: 10px; letter-spacing: 0.04em; }
  .game-badges > .badge, .game-badges > .game-status { height: 24px; min-height: 24px; padding: 0 8px; font-size: 10px; }
  .quick-game-btn { flex-basis: 46px; width: 46px; height: 46px; }
}
</style>


