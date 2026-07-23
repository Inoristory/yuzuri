import { defineStore } from 'pinia'
import { ref, shallowRef, shallowReactive, onUnmounted } from 'vue'
import type { Company, GameAssets, GameInfo, LaunchOptions, LaunchPreset } from '../types/game'
import type { GameBackgroundConfig } from '../types/background'
import { getServerLabel, getDetectMethodLabel, RECENT_GAMES_MAX, PATH_VALIDATION_TTL, POLL_INTERVAL, POLL_START_DELAY, SAVE_DEBOUNCE_MS } from '../utils/game'
import { PATH_VALIDATION_WORKERS, GIVE_UP_AFTER_MS } from '../../../shared/constants'

export type LaunchPhase = 'idle' | 'detecting' | 'launching' | 'running' | 'failed'

export const useGameStore = defineStore('game', () => {
  const companies = shallowRef<Company[]>([])
  const currentCompany = ref<Company | null>(null)
  const currentGame = ref<GameInfo | null>(null)
  const gamePaths = ref<Record<string, string | null>>({})
  const customPaths = ref<Record<string, string | null>>({})
  const isLaunching = ref(false)
  const launchPhase = ref<LaunchPhase>('idle')
  const showSettings = ref(false)
  const isRunning = ref(false)
  const runningPid = ref<number | null>(null)
  const runningSince = ref<number | null>(null)
  const everHadPid = ref(false)
  let launchStartTime = 0
  const gameAssets = shallowReactive<Record<string, GameAssets>>({})
  const launchArgs = ref<Record<string, string>>({})
  const launchOptions = ref<Record<string, LaunchOptions>>({})
  const launchPresets = shallowRef<Record<string, Record<string, LaunchPreset>>>({})
  const activePresets = ref<Record<string, string>>({})
  const recentGames = ref<string[]>([])
  const lastCompanyId = ref<string | null>(null)
  const lastGameId = ref<string | null>(null)
  const invalidPaths = ref<Record<string, boolean>>({})
  const launchError = ref<string | null>(null)
  const isDetecting = ref(false)
  const closeToTray = ref(true)
  const hideAfterLaunch = ref(false)
  const launchOnStartup = ref(false)
  const useDynamicBackgrounds = ref(true)
  const downloadPath = ref<string | null>(null)
  const screenshotPath = ref<string | null>(null)
  const autoVerifyDownloads = ref(true)
  const downloadSpeedLimit = ref(0)
  const screenshotFormat = ref('png')
  const autoScreenshot = ref(false)
  const backgroundConfigs = ref<Record<string, GameBackgroundConfig>>({})
  const defaultBackgroundConfig: GameBackgroundConfig = Object.freeze({
    bgType: 'auto',
    enableCustomBg: false,
    customBgFile: null,
    bgVolume: 0,
    lastBgFile: null
  })
  const gameVersions = ref<Record<string, string | null>>({})
  const gameServers = ref<Record<string, string | null>>({})
  const detectionMethods = ref<Record<string, 'registry' | 'scan' | 'custom' | null>>({})
  let checkTimer: ReturnType<typeof setTimeout> | null = null
  let checking = false
  let statusRequest: Promise<void> | null = null
  let saveTimer: ReturnType<typeof setTimeout> | null = null
  let saveInFlight: Promise<boolean> | null = null
  let pendingSaveResolvers: Array<(saved: boolean) => void> = []
  let removeCompaniesListener: (() => void) | null = null
  let removePathMigrationListener: (() => void) | null = null
  const detailsInFlight = new Map<string, Promise<void>>()
  const gameAssetsInFlight = new Map<string, Promise<void>>()
  const gamesById = new Map<string, GameInfo>()
  const pathValidationCache = new Map<string, { path: string; valid: boolean; checkedAt: number }>()
  let initRequest: Promise<void> | null = null
  let skipNextCompaniesUpdate = false

  async function loadSettings() {
    const raw = await window.api.loadSettings()
    if (raw) {
      try {
        const data = JSON.parse(raw)
        if (data.customPaths) {
          customPaths.value = data.customPaths
        }
        if (data.launchArgs) {
          launchArgs.value = data.launchArgs
        }
        if (data.launchOptions) {
          launchOptions.value = data.launchOptions
        }
        if (data.launchPresets) {
          launchPresets.value = data.launchPresets
        }
        if (data.activePresets) {
          activePresets.value = data.activePresets
        }
        if (Array.isArray(data.recentGames)) {
          recentGames.value = data.recentGames
        }
        if (typeof data.lastCompanyId === 'string') {
          lastCompanyId.value = data.lastCompanyId
        }
        if (typeof data.lastGameId === 'string') {
          lastGameId.value = data.lastGameId
        }
        if (typeof data.closeToTray === 'boolean') {
          closeToTray.value = data.closeToTray
        }
        if (typeof data.hideAfterLaunch === 'boolean') {
          hideAfterLaunch.value = data.hideAfterLaunch
        }
        if (typeof data.launchOnStartup === 'boolean') {
          launchOnStartup.value = data.launchOnStartup
        }
        if (typeof data.useDynamicBackgrounds === 'boolean') {
          useDynamicBackgrounds.value = data.useDynamicBackgrounds
        }
        if (typeof data.downloadPath === 'string' || data.downloadPath === null) {
          downloadPath.value = data.downloadPath
        }
        if (typeof data.screenshotPath === 'string' || data.screenshotPath === null) {
          screenshotPath.value = data.screenshotPath
        }
        if (typeof data.autoVerifyDownloads === 'boolean') {
          autoVerifyDownloads.value = data.autoVerifyDownloads
        }
        if (typeof data.downloadSpeedLimit === 'number') {
          downloadSpeedLimit.value = data.downloadSpeedLimit
        }
        if (typeof data.screenshotFormat === 'string') {
          screenshotFormat.value = data.screenshotFormat
        }
        if (typeof data.autoScreenshot === 'boolean') {
          autoScreenshot.value = data.autoScreenshot
        }
        if (data.backgroundConfigs && typeof data.backgroundConfigs === 'object') {
          backgroundConfigs.value = data.backgroundConfigs
        }
      } catch { /* ignore */ }
    }
  }

  async function applyCompaniesData(data: Company[]) {
    companies.value = data
    gamesById.clear()
    for (const company of data) {
      for (const game of company.games) gamesById.set(game.id, game)
    }

    for (const company of companies.value) {
      for (const game of company.games) {
        if (customPaths.value[game.id]) {
          game.exePath = customPaths.value[game.id]
          gamePaths.value[game.id] = customPaths.value[game.id]
          detectionMethods.value[game.id] = 'custom'
        } else {
          gamePaths.value[game.id] = game.exePath
          detectionMethods.value[game.id] = game.detectedVia
        }
        gameServers.value[game.id] = game.server
        gameVersions.value[game.id] = game.version
      }
    }
    const pathsToValidate = new Map<string, string>()
    for (const company of companies.value) {
      for (const game of company.games) {
        const path = customPaths.value[game.id] || game.exePath
        if (path) pathsToValidate.set(game.id, path)
        else {
          delete invalidPaths.value[game.id]
          pathValidationCache.delete(game.id)
        }
      }
    }
    const validationQueue = [...pathsToValidate.entries()]
    let nextValidationIndex = 0
    const validationWorker = async () => {
      while (nextValidationIndex < validationQueue.length) {
        const entry = validationQueue[nextValidationIndex++]
        if (!entry) return
        const [gameId, path] = entry
        invalidPaths.value[gameId] = !(await validateGamePath(gameId, path))
      }
    }
    await Promise.all(Array.from({ length: Math.min(PATH_VALIDATION_WORKERS, validationQueue.length) }, () => validationWorker()))

    if (currentCompany.value) {
      const nextCompany = companies.value.find(company => company.id === currentCompany.value?.id)
      currentCompany.value = nextCompany || null
      if (currentGame.value && nextCompany) {
        currentGame.value = nextCompany.games.find(game => game.id === currentGame.value?.id) || null
      }
    }
  }

  let removeRuntimeListener: (() => void) | null = window.api.onGameRuntimeStopped((gameId) => {
    if (currentGame.value?.id === gameId) {
      void checkGameStatus()
    }
  })

  async function init() {
    if (initRequest) return initRequest

    const request = (async () => {
      isDetecting.value = true
      removeCompaniesListener?.()
      removeCompaniesListener = window.api.onCompaniesUpdated((updatedCompanies) => {
        isDetecting.value = false
        if (skipNextCompaniesUpdate) {
          skipNextCompaniesUpdate = false
          return
        }
        void applyCompaniesData(updatedCompanies).catch((error) => {
          console.error('Failed to apply company update', error)
        })
      })
      removePathMigrationListener?.()
      removePathMigrationListener = window.api.onGamePathMigrated(({ gameId, newPath }) => {
        customPaths.value[gameId] = newPath
        gamePaths.value[gameId] = newPath
        detectionMethods.value[gameId] = 'custom'
        invalidPaths.value[gameId] = false
        pathValidationCache.set(gameId, { path: newPath, valid: true, checkedAt: Date.now() })
        const game = gamesById.get(gameId)
        if (game) {
          game.exePath = newPath
          game.detectedVia = 'custom'
        }
        if (currentGame.value?.id === gameId) {
          currentGame.value.exePath = newPath
          currentGame.value.detectedVia = 'custom'
        }
      })
      await loadSettings()
      const data = await window.api.getCompanies()
      await applyCompaniesData(data)
      if (data.some(company => company.games.some(game => game.exePath || game.detectedVia))) {
        isDetecting.value = false
      }
    })()

    initRequest = request
    try {
      await request
    } finally {
      if (initRequest === request) initRequest = null
    }
  }

  async function validateGamePath(gameId: string, path: string): Promise<boolean> {
    const cached = pathValidationCache.get(gameId)
    if (cached && cached.path === path && Date.now() - cached.checkedAt < PATH_VALIDATION_TTL) {
      return cached.valid
    }
    const valid = await window.api.validateGamePath(path)
    pathValidationCache.set(gameId, { path, valid, checkedAt: Date.now() })
    return valid
  }

  async function loadGameAssets(gameId: string) {
    if (gameAssets[gameId]) return
    const existingRequest = gameAssetsInFlight.get(gameId)
    if (existingRequest) return existingRequest

    const request = (async () => {
      const assets = await window.api.getGameAssets(gameId)
      if (assets) gameAssets[gameId] = assets
    })()
    gameAssetsInFlight.set(gameId, request)
    try {
      await request
    } finally {
      if (gameAssetsInFlight.get(gameId) === request) gameAssetsInFlight.delete(gameId)
    }
  }

  function serializeSettings(): string {
    return JSON.stringify({
      customPaths: customPaths.value,
      launchArgs: launchArgs.value,
      launchOptions: launchOptions.value,
      launchPresets: launchPresets.value,
      activePresets: activePresets.value,
      recentGames: recentGames.value,
      lastCompanyId: lastCompanyId.value,
      lastGameId: lastGameId.value,
      closeToTray: closeToTray.value,
      hideAfterLaunch: hideAfterLaunch.value,
      launchOnStartup: launchOnStartup.value,
      useDynamicBackgrounds: useDynamicBackgrounds.value,
      downloadPath: downloadPath.value,
      screenshotPath: screenshotPath.value,
      autoVerifyDownloads: autoVerifyDownloads.value,
      downloadSpeedLimit: downloadSpeedLimit.value,
      screenshotFormat: screenshotFormat.value,
      autoScreenshot: autoScreenshot.value,
      backgroundConfigs: backgroundConfigs.value
    })
  }

  function saveSettings(): Promise<boolean> {
    if (saveTimer) clearTimeout(saveTimer)

    const result = new Promise<boolean>((resolve) => {
      pendingSaveResolvers.push(resolve)
    })

    saveTimer = setTimeout(() => {
      saveTimer = null
      const resolvers = pendingSaveResolvers
      pendingSaveResolvers = []
      const snapshot = serializeSettings()
      const request = (saveInFlight || Promise.resolve())
        .catch(() => undefined)
        .then(() => window.api.saveSettings(snapshot))
        .catch(() => false)

      saveInFlight = request
      void request.then((saved) => {
        resolvers.forEach(resolve => resolve(saved))
      }).finally(() => {
        if (saveInFlight === request) saveInFlight = null
      })
    }, SAVE_DEBOUNCE_MS)

    return result
  }

  async function getEffectivePath(gameId: string): Promise<string | null> {
    if (customPaths.value[gameId]) return customPaths.value[gameId]
    return await window.api.getGamePath(gameId)
  }

  async function selectCompany(company: Company) {
    currentCompany.value = company
    currentGame.value = null
    lastCompanyId.value = company.id
    void saveSettings()

    await Promise.all(company.games.map(async (game) => {
      if (!gamePaths.value[game.id]) {
        gamePaths.value[game.id] = await getEffectivePath(game.id)
        game.exePath = gamePaths.value[game.id]
        detectionMethods.value[game.id] = customPaths.value[game.id] ? 'custom' : null
      }
    }))
  }

  async function selectGame(game: GameInfo) {
    currentGame.value = game
    launchPhase.value = game.exePath ? 'detecting' : 'idle'
    launchStartTime = 0
    isRunning.value = false
    runningPid.value = null
    runningSince.value = null
    everHadPid.value = false
    lastCompanyId.value = game.company
    lastGameId.value = game.id
    void saveSettings()
    if (game.exePath) {
      invalidPaths.value[game.id] = !(await validateGamePath(game.id, game.exePath))
    }
    // Also detect server if not already known
    detectGameDetails(game)
    const running = await window.api.checkGameRunningById(game.id, game.exePath || undefined)
    if (currentGame.value?.id === game.id && running.running) {
      isRunning.value = true
      launchPhase.value = 'running'
      runningPid.value = running.pid ?? null
      runningSince.value = running.startedAt ?? Date.now()
      everHadPid.value = true
      startChecking()
    } else if (currentGame.value?.id === game.id) {
      launchPhase.value = 'idle'
    }
  }



  function getGameById(gameId: string): GameInfo | null {
    return gamesById.get(gameId) || null
  }

  function recordRecentGame(gameId: string) {
    recentGames.value = [gameId, ...recentGames.value.filter(id => id !== gameId)].slice(0, RECENT_GAMES_MAX)
    void saveSettings()
  }

  function saveLaunchPreset(gameId: string, name: string): boolean {
    const presetName = name.trim()
    if (!presetName) return false
    if (!launchPresets.value[gameId]) launchPresets.value[gameId] = {}
    launchPresets.value[gameId][presetName] = {
      args: launchArgs.value[gameId] || '',
      options: { ...(launchOptions.value[gameId] || { popupWindow: false, useD3d12: false }) }
    }
    activePresets.value[gameId] = presetName
    void saveSettings()
    return true
  }

  function applyLaunchPreset(gameId: string, name: string) {
    const preset = launchPresets.value[gameId]?.[name]
    if (!preset) return
    launchArgs.value[gameId] = preset.args
    launchOptions.value[gameId] = { ...preset.options }
    activePresets.value[gameId] = name
    void saveSettings()
  }

  function deleteLaunchPreset(gameId: string, name: string) {
    if (!launchPresets.value[gameId]?.[name]) return
    delete launchPresets.value[gameId][name]
    if (activePresets.value[gameId] === name) delete activePresets.value[gameId]
    void saveSettings()
  }

  function renameLaunchPreset(gameId: string, oldName: string, newName: string): boolean {
    const nextName = newName.trim()
    const preset = launchPresets.value[gameId]?.[oldName]
    if (!preset || !nextName || nextName === oldName) return false
    if (launchPresets.value[gameId]?.[nextName]) return false
    launchPresets.value[gameId][nextName] = preset
    delete launchPresets.value[gameId][oldName]
    if (activePresets.value[gameId] === oldName) activePresets.value[gameId] = nextName
    void saveSettings()
    return true
  }

  function detectGameDetails(game: GameInfo): Promise<void> {
    if (!game.exePath) return Promise.resolve()
    const exePath = game.exePath
    const existingRequest = detailsInFlight.get(game.id)
    if (existingRequest) return existingRequest

    const request = (async () => {
      const promises: Promise<void>[] = []
      if (!gameServers.value[game.id]) {
        promises.push(
          window.api.detectGameServer(game.id, exePath).then(server => {
            if (server) {
              gameServers.value[game.id] = server
              game.server = server
            }
          })
        )
      }
      if (!gameVersions.value[game.id]) {
        promises.push(
          window.api.getGameVersion(exePath).then(version => {
            if (version) {
              gameVersions.value[game.id] = version
              game.version = version
            }
          })
        )
      }
      await Promise.all(promises)
    })()

    detailsInFlight.set(game.id, request)
    return request.finally(() => detailsInFlight.delete(game.id))
  }

  async function setGamePath(gameId: string, path: string | null) {
    customPaths.value[gameId] = path
    detectionMethods.value[gameId] = path ? 'custom' : null
    gamePaths.value[gameId] = path || await window.api.getGamePath(gameId)
    if (gamePaths.value[gameId]) {
      invalidPaths.value[gameId] = !(await validateGamePath(gameId, gamePaths.value[gameId]!))
    } else {
      delete invalidPaths.value[gameId]
      pathValidationCache.delete(gameId)
    }

    if (currentCompany.value) {
      const game = currentCompany.value.games.find(g => g.id === gameId)
      if (game) {
        game.exePath = gamePaths.value[gameId]
        game.detectedVia = detectionMethods.value[gameId]
      }
    }
    if (currentGame.value && currentGame.value.id === gameId) {
      currentGame.value.exePath = gamePaths.value[gameId]
      currentGame.value.detectedVia = detectionMethods.value[gameId]
      launchPhase.value = 'idle'
    }

    await saveSettings()
  }

  async function launchGame(): Promise<boolean> {
    launchError.value = null
    if (!currentGame.value) {
      launchPhase.value = 'failed'
      launchError.value = '未选择游戏'
      return false
    }
    const gameId = currentGame.value.id
    const exePath = gamePaths.value[currentGame.value.id] || currentGame.value.exePath
    if (!exePath) {
      launchPhase.value = 'failed'
      launchError.value = '未找到游戏路径，请先"定位游戏"'
      return false
    }
    if (!(await validateGamePath(currentGame.value.id, exePath))) {
      launchPhase.value = 'failed'
      invalidPaths.value[currentGame.value.id] = true
      launchError.value = '游戏路径已失效，请重新定位游戏'
      return false
    }
    invalidPaths.value[currentGame.value.id] = false

    launchPhase.value = 'launching'
    isLaunching.value = true
    try {
      const presetName = activePresets.value[gameId]
      const preset = presetName ? launchPresets.value[gameId]?.[presetName] : null
      const args = preset?.args ?? launchArgs.value[gameId] ?? ''
      const options = preset?.options ?? launchOptions.value[gameId] ?? { popupWindow: false, useD3d12: false }
      const result = await window.api.launchGame(currentGame.value.id, exePath, args, options)
      if (!result.success) {
        if (result.alreadyRunning || result.code === 'already-running') {
          isRunning.value = true
          launchPhase.value = 'running'
          runningPid.value = result.pid ?? null
          runningSince.value = runningSince.value || Date.now()
          everHadPid.value = true
          startChecking()
        } else {
          launchPhase.value = 'failed'
        }
        launchError.value = result.error || '启动失败：未知错误'
        return false
      }
      // Set running immediately so the button shows "正在启动"
      // before polling confirms the PID. Prevents "click -> nothing" feeling.
      isRunning.value = true
      launchPhase.value = 'running'
      runningPid.value = result.pid ?? null
      runningSince.value = result.startedAt ?? Date.now()
      everHadPid.value = !!result.pid
      launchStartTime = Date.now()
      recordRecentGame(currentGame.value.id)
      startChecking()
      return true
    } catch (err) {
      launchPhase.value = 'failed'
      launchError.value = `启动出错: ${err instanceof Error ? err.message : String(err)}`
      return false
    } finally {
      isLaunching.value = false
    }
  }

  async function checkGameStatusInternal() {
    if (!currentGame.value) return
    if (runningPid.value !== null) {
      const result = await window.api.checkGameRunningByPid(runningPid.value)
      if (result.running) {
        isRunning.value = true
        launchPhase.value = 'running'
        if (!runningSince.value) runningSince.value = Date.now()
        return
      }
      runningPid.value = null
    }
    const exePath = gamePaths.value[currentGame.value.id] || currentGame.value.exePath
    const result = await window.api.checkGameRunningById(currentGame.value.id, exePath || undefined)
    if (result.running) {
      isRunning.value = true
      launchPhase.value = 'running'
      if (!runningSince.value) runningSince.value = result.startedAt ?? Date.now()
      runningPid.value = result.pid ?? null
      everHadPid.value = true
      return
    }
    if (everHadPid.value) {
      isRunning.value = false
      launchPhase.value = 'idle'
      runningSince.value = null
    } else if (launchStartTime > 0 && Date.now() - launchStartTime > GIVE_UP_AFTER_MS) {
      isRunning.value = false
      launchPhase.value = 'failed'
      runningSince.value = null
      stopChecking()
    }
  }

  async function checkGameStatus() {
    if (statusRequest) return statusRequest
    const request = checkGameStatusInternal()
    statusRequest = request
    try {
      await request
    } finally {
      if (statusRequest === request) statusRequest = null
    }
  }

  async function pollLoop() {
    if (checking || !currentGame.value) return
    checkTimer = null
    checking = true
    try {
      await checkGameStatus()
    } catch {
      // A transient IPC/process probe failure should not stop future checks.
    } finally {
      checking = false
      if (isRunning.value && currentGame.value && !checkTimer) {
        checkTimer = setTimeout(pollLoop, POLL_INTERVAL)
      }
    }
  }

  function startChecking() {
    stopChecking()
    checkTimer = setTimeout(pollLoop, POLL_START_DELAY)
  }

  function stopChecking() {
    if (checkTimer) {
      clearTimeout(checkTimer)
      checkTimer = null
    }
    checking = false
  }

  onUnmounted(() => {
    removeCompaniesListener?.()
    removePathMigrationListener?.()
    removeRuntimeListener?.()
    stopChecking()
  })

  async function locateGame(gameId: string): Promise<boolean> {
    launchError.value = null
    const folderPath = await window.api.openFolderDialog()
    if (!folderPath) return false

    const exePath = await window.api.scanFolderForExe(gameId, folderPath)
    if (!exePath) {
      launchError.value = '\u672a\u5728\u6240\u9009\u6587\u4ef6\u5939\u4e2d\u627e\u5230\u6e38\u620f\u542f\u52a8\u6587\u4ef6\uff0c\u8bf7\u9009\u62e9\u5305\u542b\u6e38\u620f exe \u7684\u6587\u4ef6\u5939'
      return false
    }

    await setGamePath(gameId, exePath)
    return true
  }

  async function refreshGames() {
    isDetecting.value = true
    skipNextCompaniesUpdate = true
    pathValidationCache.clear()
    try {
      const data: Company[] = await window.api.getCompanies(true)
      await applyCompaniesData(data)
    } finally {
      isDetecting.value = false
    }
  }

  function goBack() {
    stopChecking()
    if (currentGame.value) {
      currentGame.value = null
      launchPhase.value = 'idle'
    } else if (currentCompany.value) {
      currentCompany.value = null
      runningPid.value = null
      runningSince.value = null
      everHadPid.value = false
      isRunning.value = false
      launchPhase.value = 'idle'
    }
  }

  async function killGame(): Promise<boolean> {
    if (!currentGame.value) return false
    const result = await window.api.killGame(currentGame.value.id, runningPid.value)
    if (result.success) {
      isRunning.value = false
      runningSince.value = null
      runningPid.value = null
      everHadPid.value = false
      launchPhase.value = 'idle'
      stopChecking()
    } else {
      launchError.value = '结束游戏失败，请确认游戏仍在运行且当前用户拥有结束进程的权限'
    }
    return result.success
  }

  const getServerLabelLocal = (serverId: string | null): string => getServerLabel(serverId)
  const getDetectMethodLabelLocal = (method: string | null): string => getDetectMethodLabel(method)

  function getBackgroundConfig(gameId: string): GameBackgroundConfig {
    const cfg = backgroundConfigs.value[gameId]
    if (cfg) return cfg
    return defaultBackgroundConfig
  }

  async function setBackgroundConfig(gameId: string, config: Partial<GameBackgroundConfig>) {
    const current = getBackgroundConfig(gameId)
    backgroundConfigs.value = {
      ...backgroundConfigs.value,
      [gameId]: { ...current, ...config }
    }
    await saveSettings()
  }

  return {
    companies,
    currentCompany,
    currentGame,
    gamePaths,
    customPaths,
    isLaunching,
    launchPhase,
    showSettings,
    isRunning,
    runningPid,
    runningSince,
    gameAssets,
    launchArgs,
    launchOptions,
    launchPresets,
    activePresets,
    closeToTray,
    hideAfterLaunch,
    launchOnStartup,
    useDynamicBackgrounds,
    downloadPath,
    screenshotPath,
    autoVerifyDownloads,
    downloadSpeedLimit,
    screenshotFormat,
    autoScreenshot,
    recentGames,
    lastCompanyId,
    lastGameId,
    invalidPaths,
    launchError,
    isDetecting,
    gameVersions,
    gameServers,
    detectionMethods,
    loadSettings,
    init,
    selectCompany,
    selectGame,
    getGameById,
    recordRecentGame,
    saveLaunchPreset,
    applyLaunchPreset,
    deleteLaunchPreset,
    renameLaunchPreset,
    setGamePath,
    locateGame,
    launchGame,
    killGame,
    refreshGames,
    goBack,
    getServerLabel: getServerLabelLocal,
    getDetectMethodLabel: getDetectMethodLabelLocal,
    loadGameAssets,
    detectGameDetails,
    saveSettings,
    backgroundConfigs,
    getBackgroundConfig,
    setBackgroundConfig
  }
})





