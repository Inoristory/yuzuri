import { app, BrowserWindow, ipcMain, dialog, Tray, Menu, nativeImage, type NativeImage, type MenuItemConstructorOptions } from 'electron'
import { dirname, join, relative, parse as parsePath } from 'path'
import { pathToFileURL } from 'url'
import { is } from '@electron-toolkit/utils'
import { accessSync, constants, existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { access, appendFile, readFile, rename, stat, writeFile } from 'fs/promises'
import { execFile } from 'child_process'
import { checkGameUpdate, getDefaultMaintenanceTarget, installGamePackage, uninstallGamePackage, pauseDownload, resumeDownload, cancelDownload, getDiskSpace, hasActiveDownload, type GameUpdateCheckResult, type GameMaintenanceResult, type GameUninstallResult } from './game-maintenance'
import { logger, type LogEntry } from './logger'
import { performance } from 'perf_hooks'
import * as platform from './platform'
import { SettingsStore, type PersistedSettings } from './settings-store'

const now = () => performance.now()
const pLimit = (concurrency: number) => {
  const queue: (() => void)[] = []
  let active = 0
  const next = () => { if (queue.length > 0) queue.shift()!() }
  return <T>(fn: () => Promise<T>): Promise<T> => new Promise((resolve, reject) => {
    const run = () => { active++; fn().then(resolve, reject).finally(() => { active--; next() }) }
    if (active < concurrency) run()
    else queue.push(run)
  })
}

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let trayRefreshTimer: ReturnType<typeof setTimeout> | null = null
const settingsStore = new SettingsStore(() => app.getPath('userData'))

function createTrayIcon(): NativeImage {
  // Create a 32x32 colored circle as tray icon
  const size = 32
  const canvas = Buffer.alloc(size * size * 4)
  const cx = size / 2, cy = size / 2, r = size / 2 - 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx, dy = y - cy
      const dist = Math.sqrt(dx * dx + dy * dy)
      const idx = (y * size + x) * 4
      if (dist <= r) {
        // Green gradient circle (matching accent green)
        const alpha = Math.max(0, 1 - (dist / r) * 0.3)
        canvas[idx] = 0       // R
        canvas[idx + 1] = 230 // G
        canvas[idx + 2] = 118 // B
        canvas[idx + 3] = Math.round(255 * alpha) // A
      } else {
        canvas[idx + 3] = 0 // transparent
      }
    }
  }
  return nativeImage.createFromBuffer(canvas, { width: size, height: size })
}

function showMainWindow(): void {
  if (mainWindow) {
    mainWindow.show()
    mainWindow.focus()
  }
}

function buildTrayMenu(): MenuItemConstructorOptions[] {
  const gameMenus: MenuItemConstructorOptions[] = Object.entries(COMPANY_CONFIG).map(([companyId, company]) => {
    const games = (GAMES_BY_COMPANY[companyId] || [])
      .map(([gameId, game]) => ({
        label: game.name,
        click: () => { void launchGameFromTray(gameId) }
      }))

    return {
      label: company.name,
      submenu: games.length > 0 ? games : [{ label: 'No games available', enabled: false }]
    }
  })

  const template: MenuItemConstructorOptions[] = [
    { label: '显示窗口', click: showMainWindow }
  ]

  if (gameMenus.length > 0) {
    template.push(
      { type: 'separator' },
      { label: 'Quick Launch', submenu: gameMenus }
    )
  }

  template.push(
    { type: 'separator' },
    {
      label: 'Exit',
      click: () => {
        tray?.destroy()
        tray = null
        app.quit()
      }
    }
  )
  return template
}

function refreshTrayMenu(): void {
  if (!tray) return
  tray.setContextMenu(Menu.buildFromTemplate(buildTrayMenu()))
}

function scheduleTrayMenuRefresh(): void {
  if (trayRefreshTimer) clearTimeout(trayRefreshTimer)
  trayRefreshTimer = setTimeout(() => {
    trayRefreshTimer = null
    refreshTrayMenu()
  }, 250)
}

function createTray(): void {
  tray = new Tray(createTrayIcon())
  tray.setToolTip('YUZURI')
  refreshTrayMenu()

  // Double-click on tray icon shows window
  tray.on('double-click', showMainWindow)
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 960,
    minHeight: 600,
    resizable: true,
    maximizable: false,
    show: false,
    frame: false,
    transparent: false,
    backgroundColor: '#0A0A0F',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,   // needed for preload to use Node.js
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: !is.dev   // allow file:/// assets in dev (Vite on http://localhost)
    }
  })

  mainWindow.on('ready-to-show', () => {
    if (!process.argv.includes('--hidden')) {
      mainWindow?.show()
    }
  })

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    void writeDiagnosticLog('render-process-gone', details)
  })
  mainWindow.webContents.on('unresponsive', () => {
    void writeDiagnosticLog('render-process-unresponsive', {
      url: mainWindow?.webContents.getURL() || ''
    })
  })

  // DevTools are closed by default; open manually via Ctrl+Shift+I if needed
  // if (is.dev) {
  //   mainWindow.webContents.openDevTools()
  // }

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

process.on('uncaughtException', (error) => {
  void writeDiagnosticLog('uncaught-exception', error)
  setTimeout(() => app.quit(), 0)
})

process.on('unhandledRejection', (reason) => {
  void writeDiagnosticLog('unhandled-rejection', reason)
})

app.whenReady().then(() => {
  loadGameRegistry()
  applyLoginItemSettings(settingsStore.read())
  createWindow()
  createTray()
  startRuntimeMonitor()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      loadGameRegistry()
      createWindow()
    }
  })
})

app.on('before-quit', () => {
  stopRuntimeMonitor()
  if (trayRefreshTimer) {
    clearTimeout(trayRefreshTimer)
    trayRefreshTimer = null
  }
  tray?.destroy()
  tray = null
})

app.on('window-all-closed', () => {
  // On Windows, minimize to tray instead of quitting
  if (process.platform !== 'darwin') {
    // Don't quit 鈥?minimize to tray
    mainWindow?.hide()
  }
})

// Window controls
ipcMain.on('window-minimize', () => mainWindow?.minimize())
ipcMain.on('window-maximize', () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize()
  } else {
    mainWindow?.maximize()
  }
})
ipcMain.on('window-close', () => {
  const settings = settingsStore.read()
  if (settings.closeToTray !== false) {
    mainWindow?.hide()
    return
  }
  tray?.destroy()
  tray = null
  app.quit()
})

ipcMain.on('window-close-force', () => {
  tray?.destroy()
  tray = null
  app.quit()
})
ipcMain.on('window-set-always-on-top', (_, value: boolean) => {
  mainWindow?.setAlwaysOnTop(value)
})

// Game detection and launch
interface GameInfo {
  id: string
  name: string
  nameEn: string
  company: string
  exePath: string | null
  iconPath: string | null
  detectedVia: 'registry' | 'scan' | 'custom' | null
  server: string | null
  version: string | null
}

interface ServerDef {
  id: string
  name: string
}

interface GameRegistryEntry {
  name: string
  nameEn: string
  company: string
  exeNames: string[]
  pathPatterns: string[]
  registryKeys: string[]
  configIniPaths: string[]
  servers: ServerDef[]
}

interface GameRegistryData {
  companies: Record<string, { name: string; nameEn: string }>
  games: (GameRegistryEntry & { id: string })[]
}

interface CompanyInfo {
  id: string
  name: string
  nameEn: string
  games: GameInfo[]
}

let DRIVES: string[] = []
let GAME_REGISTRY: Record<string, GameRegistryEntry> = {}
let COMPANY_CONFIG: Record<string, { name: string; nameEn: string }> = {}
let GAMES_BY_COMPANY: Record<string, Array<[string, GameRegistryEntry]>> = {}

// 30-second TTL cache for get-companies to avoid redundant re-detection
let companiesCache: { timestamp: number; data: CompanyInfo[] } | null = null
const COMPANIES_CACHE_TTL = 30000
const GAME_PATH_CACHE_TTL = 60000
const gamePathCache = new Map<string, {
  timestamp: number
  result: { exePath: string | null; detectedVia: 'registry' | 'scan' | 'custom' | null }
}>()
const gamePathRequests = new Map<string, Promise<{ exePath: string | null; detectedVia: 'registry' | 'scan' | 'custom' | null }>>()
let companiesRequest: Promise<CompanyInfo[]> | null = null
const resourcePathCache = new Map<string, string | null>()
const gameAssetsCache = new Map<string, ReturnType<typeof buildGameAssets>>()
const GAME_DETAILS_CACHE_TTL = 5 * 60 * 1000
const gameDetailsCache = new Map<string, {
  timestamp: number
  result: { server: string | null; version: string | null }
}>()
const gameDetailsRequests = new Map<string, Promise<{ server: string | null; version: string | null }>>()

function getGameRegistryPath(): string {
  const candidates = [
    join(app.getAppPath(), 'resources', 'games.json'),
    join(process.resourcesPath || '', 'games.json'),
    join(__dirname, '..', '..', 'resources', 'games.json'),
    join(__dirname, 'resources', 'games.json')
  ]
  for (const p of candidates) {
    if (existsSync(p)) return p
  }
  return candidates[0]
}

function loadGameRegistry(): void {
  try {
    const jsonPath = getGameRegistryPath()
    const raw = readFileSync(jsonPath, 'utf-8')
    const data: GameRegistryData = JSON.parse(raw)
    if (!data || typeof data !== 'object' || !data.companies || !Array.isArray(data.games)) {
      throw new Error('Invalid games registry format')
    }

    COMPANY_CONFIG = data.companies
    GAME_REGISTRY = {}
    GAMES_BY_COMPANY = {}
    for (const game of data.games) {
      if (!game || typeof game.id !== 'string' || !game.company || !Array.isArray(game.exeNames)) continue
      const { id, ...entry } = game
      GAME_REGISTRY[id] = entry
      if (!GAMES_BY_COMPANY[entry.company]) GAMES_BY_COMPANY[entry.company] = []
      GAMES_BY_COMPANY[entry.company].push([id, entry])
    }
    DRIVES = platform.getAvailableDrives()
  } catch (error) {
    COMPANY_CONFIG = {}
    GAME_REGISTRY = {}
    GAMES_BY_COMPANY = {}
    DRIVES = []
    void writeDiagnosticLog('game-registry-load-failed', error)
  }

  companiesCache = null
  gamePathCache.clear()
  gamePathRequests.clear()
  resourcePathCache.clear()
  gameAssetsCache.clear()
  gameDetailsCache.clear()
  gameDetailsRequests.clear()
  registryCache.clear()
}

const SCAN_SUBDIRS = ['', 'game', 'launcher', 'bin', 'windows', 'Win64', 'Binaries/Win64', 'content', 'Game']

// ─── Registry-based Game Detection ──────────────────────────────────────────

const REGISTRY_CACHE_TTL = 60000
const registryCache = new Map<string, { timestamp: number; value: string | null }>()

function queryRegistryValue(keyPath: string): Promise<string | null> {
  const cached = registryCache.get(keyPath)
  if (cached && now() - cached.timestamp < REGISTRY_CACHE_TTL) return Promise.resolve(cached.value)

  return new Promise((resolve) => {
    execFile('reg.exe', ['query', keyPath, '/ve'], { timeout: 3000, windowsHide: true }, (error, stdout) => {
      const value = error || !stdout.trim() ? null : parseRegDefaultValue(stdout)
      registryCache.set(keyPath, { timestamp: now(), value })
      resolve(value)
    })
  })
}

function queryRegistry(keyPath: string): Promise<string | null> {
  const normalizedPath = keyPath.startsWith('HK') ? keyPath : 'HKCU\\' + keyPath
  return queryRegistryValue(normalizedPath).then((value) => {
    if (value || !normalizedPath.startsWith('HKCU')) return value
    return queryRegistryValue(normalizedPath.replace(/^HKCU/, 'HKLM'))
  })
}

/**
 * Parse the default value from `reg query` output.
 * Example output:
 *   ! REG.EXE VERSION 3.0
 *   HKEY_CURRENT_USER\Software\miHoYo\原神
 *       (Default)    REG_SZ    D:\Program Files\miHoYo\
 */
function parseRegDefaultValue(output: string): string | null {
  const lines = output.split('\n')
  for (const line of lines) {
    const trimmed = line.trim()
    // Match lines like: (Default)    REG_SZ    value
    // or: (default)    REG_EXPAND_SZ    value
    const match = trimmed.match(/(?:\(Default\)|\(\u9ed8\u8ba4\))\s+REG_\w+\s+(.+)/i)
    if (match) {
      return match[1].trim()
    }
  }
  return null
}

/**
 * Find a game's install path by querying its Windows registry keys.
 * Returns the install directory (where the exe lives), not the exe path itself.
 */
async function findGameViaRegistry(gameId: string): Promise<string | null> {
  const game = GAME_REGISTRY[gameId]
  if (!game || !game.registryKeys || game.registryKeys.length === 0) return null

  const installPaths = await Promise.all(game.registryKeys.map(regKey => queryRegistry(regKey)))
  for (const installPath of installPaths) {
    if (installPath && existsSync(installPath)) {
      // Check if the exe actually exists in this directory
      for (const exeName of game.exeNames) {
        const exePath = join(installPath, exeName)
        if (existsSync(exePath)) return exePath
      }
      // Also check common subdirs
      for (const subdir of SCAN_SUBDIRS) {
        for (const exeName of game.exeNames) {
          const exePath = subdir ? join(installPath, subdir, exeName) : join(installPath, exeName)
          if (existsSync(exePath)) return exePath
        }
      }
    }
  }
  return null
}

function parseIni(content: string): Record<string, string> {
  const values: Record<string, string> = {}
  for (const rawLine of content.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith(';') || line.startsWith('#') || line.startsWith('[')) continue
    const separator = line.indexOf('=')
    if (separator <= 0) continue
    const key = line.slice(0, separator).trim().toLowerCase()
    const value = line.slice(separator + 1).trim()
    if (key) values[key] = value
  }
  return values
}

function getServerFromIni(values: Record<string, string>, game: GameRegistryEntry): string | null {
  const gameBiz = values.game_biz?.toLowerCase()
  const bizServer = gameBiz?.slice(gameBiz.lastIndexOf('_') + 1)
  if (bizServer && game.servers.some(server => server.id === bizServer)) return bizServer

  const cps = values.cps?.toLowerCase()
  if (cps?.includes('bilibili') && game.servers.some(server => server.id === 'bilibili')) return 'bilibili'

  const channel = Number.parseInt(values.channel || '', 10)
  if (channel === 1 && game.servers.some(server => server.id === 'cn')) return 'cn'
  if (channel === 2 && game.servers.some(server => server.id === 'bilibili')) return 'bilibili'
  if (channel === 0 && game.servers.some(server => server.id === 'global')) return 'global'
  return null
}

/**
 * Detect which server region a game belongs to by reading its config.ini
 * or examining registry values.
 */
async function detectGameServer(gameId: string, exePath: string): Promise<string | null> {
  const game = GAME_REGISTRY[gameId]
  if (!game || game.servers.length <= 1) {
    // Only one server variant or no server info — return the first/default
    return game?.servers?.[0]?.id || null
  }

  // Try to detect via config.ini in the game directory
  if (game.configIniPaths && game.configIniPaths.length > 0) {
    const gameDir = dirname(exePath)
    for (const relPath of game.configIniPaths) {
      const iniPath = join(gameDir, relPath)
      if (existsSync(iniPath)) {
        const values = parseIni(await readFile(iniPath, 'utf-8'))
        const detectedServer = getServerFromIni(values, game)
        if (detectedServer) return detectedServer
      }
    }
  }

  // Try to detect via registry values (specific to miHoYo games)
  if (game.registryKeys && game.registryKeys.length > 0) {
    for (const regKey of game.registryKeys) {
      if (regKey.includes('Cognosphere')) return 'global'
    }
  }

  // Try to detect by exe name
  const exeName = exePath.split('\\').pop() || ''
  if (exeName.toLowerCase() === 'yuanshen.exe') return 'cn'
  if (exeName.toLowerCase() === 'genshinimpact.exe') return 'global'

  return game.servers[0]?.id || null
}

/**
 * Get the game version by reading config.ini or paths specified in configIniPaths.
 */
async function getGameVersion(exePath: string, configIniPaths?: string[]): Promise<string | null> {
  const gameDir = dirname(exePath)
  const paths = configIniPaths && configIniPaths.length > 0
    ? configIniPaths
    : ['config.ini']
  for (const relPath of paths) {
    try {
      const iniPath = join(gameDir, relPath)
      const values = parseIni(await readFile(iniPath, 'utf-8'))
      if (values.game_version) return values.game_version
    } catch { /* try next path */ }
  }
  return null
}

// ─── Enhanced Game Detection (Registry + File Scan Fallback) ───────────────

/**
 * Enhanced game detection: try registry first, then fall back to file scanning.
 * Returns the exe path and how it was detected.
 */
async function detectGameExeEnhanced(gameId: string): Promise<{ exePath: string | null; detectedVia: 'registry' | 'scan' | 'custom' | null }> {
  const cached = gamePathCache.get(gameId)
  if (cached && now() - cached.timestamp < GAME_PATH_CACHE_TTL) {
    return cached.result
  }

  const existingRequest = gamePathRequests.get(gameId)
  if (existingRequest) return existingRequest

  const request = (async () => {
    const configuredPath = settingsStore.read().customPaths?.[gameId] || null
    const relocatedPath = await resolveRelocatedGamePath(gameId, configuredPath)
    if (relocatedPath) {
      if (configuredPath && relocatedPath !== configuredPath) await persistMigratedGamePath(gameId, configuredPath, relocatedPath)
      return { exePath: relocatedPath, detectedVia: 'custom' as const }
    }
    const regPath = await findGameViaRegistry(gameId)
    if (regPath) return { exePath: regPath, detectedVia: 'registry' as const }
    const scanPath = await findGameExe(gameId)
    return scanPath
      ? { exePath: scanPath, detectedVia: 'scan' as const }
      : { exePath: null, detectedVia: null }
  })()

  gamePathRequests.set(gameId, request)
  try {
    const result = await request
    gamePathCache.set(gameId, { timestamp: now(), result })
    return result
  } finally {
    gamePathRequests.delete(gameId)
  }
}

async function persistMigratedGamePath(gameId: string, oldPath: string, newPath: string): Promise<void> {
  try {
    const settings = settingsStore.read()
    const customPaths = { ...(settings.customPaths || {}), [gameId]: newPath }
    await settingsStore.save(JSON.stringify({ ...settings, customPaths }))
    mainWindow?.webContents.send('game-path-migrated', { gameId, oldPath, newPath })
  } catch (error) {
    void writeDiagnosticLog('game-path-migration-failed', { gameId, oldPath, newPath, error: String(error) })
  }
}

async function resolveRelocatedGamePath(gameId: string, configuredPath: string | null | undefined): Promise<string | null> {
  if (!configuredPath) return null
  if (existsSync(configuredPath)) return configuredPath
  if (process.platform !== 'win32') return null
  const parsed = parsePath(configuredPath)
  if (!/^[A-Za-z]:\\/.test(parsed.root)) return null
  const relativePath = relative(parsed.root, configuredPath)
  if (!relativePath || relativePath.startsWith('..')) return null
  const drives = platform.getAvailableDrives()
  const game = GAME_REGISTRY[gameId]
  for (const drive of drives) {
    const candidate = join(drive, relativePath)
    if (!game?.exeNames.some(name => name.toLowerCase() === (candidate.split(/[\\/]/).pop() || '').toLowerCase())) continue
    try {
      if ((await stat(candidate)).isFile()) return candidate
    } catch { /* try another drive */ }
  }
  return null
}

async function findGameExe(gameId: string): Promise<string | null> {
  const game = GAME_REGISTRY[gameId]
  if (!game) return null

  const candidates = new Set<string>()
  for (const drive of DRIVES) {
    for (const pattern of game.pathPatterns) {
      for (const exeName of game.exeNames) {
        candidates.add(join(drive, pattern, exeName))
      }
    }
  }

  const candidateList = [...candidates]
  let nextCandidate = 0
  let foundPath: string | null = null
  const worker = async () => {
    while (!foundPath) {
      const index = nextCandidate++
      if (index >= candidateList.length) return
      try {
        await access(candidateList[index])
        foundPath = candidateList[index]
      } catch { /* try the next candidate */ }
    }
  }

  const workerCount = Math.min(8, candidateList.length)
  await Promise.all(Array.from({ length: workerCount }, () => worker()))
  return foundPath
}

async function detectGameDetailsCached(gameId: string, exePath: string): Promise<{ server: string | null; version: string | null }> {
  const key = gameId + '\0' + exePath
  const cached = gameDetailsCache.get(key)
  if (cached && now() - cached.timestamp < GAME_DETAILS_CACHE_TTL) return cached.result

  const existingRequest = gameDetailsRequests.get(key)
  if (existingRequest) return existingRequest

  const game = GAME_REGISTRY[gameId]
  const request = Promise.all([
    detectGameServer(gameId, exePath),
    getGameVersion(exePath, game?.configIniPaths)
  ]).then(([server, version]) => ({ server, version }))
  gameDetailsRequests.set(key, request)
  try {
    const result = await request
    gameDetailsCache.set(key, { timestamp: now(), result })
    return result
  } finally {
    if (gameDetailsRequests.get(key) === request) gameDetailsRequests.delete(key)
  }
}

async function detectCompanies(): Promise<CompanyInfo[]> {
  const companyIds = Object.keys(COMPANY_CONFIG)
  const limit = pLimit(6)

  return Promise.all(companyIds.map(async (companyId) => {
    const cfg = COMPANY_CONFIG[companyId]
    const entries = GAMES_BY_COMPANY[companyId] || []

    const games = await Promise.all(entries.map(([id, info]) => limit(async () => {
      const detected = await detectGameExeEnhanced(id)
      const details = detected.exePath
        ? await detectGameDetailsCached(id, detected.exePath)
        : { server: null, version: null }
      return {
        id,
        name: info.name,
        nameEn: info.nameEn,
        company: info.company,
        exePath: detected.exePath,
        iconPath: null,
        detectedVia: detected.detectedVia,
        server: details.server,
        version: details.version
      }
    })))

    return {
      id: companyId,
      name: cfg.name,
      nameEn: cfg.nameEn,
      games
    }
  }))
}

function buildCompanySkeleton(): CompanyInfo[] {
  return Object.entries(COMPANY_CONFIG).map(([companyId, cfg]) => ({
    id: companyId,
    name: cfg.name,
    nameEn: cfg.nameEn,
    games: (GAMES_BY_COMPANY[companyId] || []).map(([id, info]) => ({
        id,
        name: info.name,
        nameEn: info.nameEn,
        company: info.company,
        exePath: null,
        iconPath: null,
        detectedVia: null,
        server: null,
        version: null
      }))
  }))
}

function startCompaniesDetection(): void {
  if (companiesRequest) return
  companiesRequest = detectCompanies()
  void companiesRequest.then((result) => {
    companiesCache = { timestamp: now(), data: result }
    mainWindow?.webContents.send('companies-updated', result)
  }).catch(() => {
    mainWindow?.webContents.send('companies-updated', companiesCache?.data || buildCompanySkeleton())
  }).finally(() => {
    companiesRequest = null
  })
}

ipcMain.handle('get-companies', async (_, forceRefresh?: boolean) => {
  if (forceRefresh) {
    companiesCache = null
    gamePathCache.clear()
  }
  if (companiesCache && now() - companiesCache.timestamp < COMPANIES_CACHE_TTL) {
    return companiesCache.data
  }
  if (forceRefresh) {
    startCompaniesDetection()
    if (companiesRequest) return companiesRequest
  }
  startCompaniesDetection()
  return companiesCache?.data || buildCompanySkeleton()
})

function isValidGameId(gameId: unknown): gameId is string {
  return typeof gameId === 'string' && !!GAME_REGISTRY[gameId]
}

type LaunchErrorCode =
  | 'invalid-game-id'
  | 'path-not-found'
  | 'path-invalid'
  | 'permission-denied'
  | 'already-running'
  | 'launch-in-progress'
  | 'startup-timeout'
  | 'launch-failed'

interface LaunchResult {
  success: boolean
  error?: string
  code?: LaunchErrorCode
  pid?: number
  startedAt?: number
  alreadyRunning?: boolean
}

interface LaunchLogEntry {
  time: string
  gameId: string
  exePath: string
  args: string
  pid?: number
  success: boolean
  error?: string
  code?: LaunchErrorCode
  source?: 'window' | 'tray'
}

const launchInFlight = new Set<string>()
interface GameRuntimeState {
  pid: number
  startedAt: number
  exePath: string
  source: 'window' | 'tray' | 'detected'
}

const runtimeStates = new Map<string, GameRuntimeState>()
let runtimeMonitorTimer: ReturnType<typeof setInterval> | null = null
interface PlaytimeSession {
  id: string
  gameId: string
  exePath: string
  startedAt: number
  endedAt: number | null
  durationMs: number
}
interface PlaytimeStoreData { sessions: PlaytimeSession[] }
const activePlaytimeSessions = new Map<string, PlaytimeSession>()
let playtimeData: PlaytimeStoreData | null = null
let playtimeWriteQueue = Promise.resolve()

function getPlaytimePath(): string { return join(app.getPath('userData'), 'playtime.json') }
function readPlaytimeData(): PlaytimeStoreData {
  if (playtimeData) return playtimeData
  try {
    const parsed = JSON.parse(readFileSync(getPlaytimePath(), 'utf-8')) as PlaytimeStoreData
    const loadedSessions = Array.isArray(parsed.sessions)
      ? parsed.sessions.filter(item => item && typeof item.gameId === 'string').map(session => {
          if (session.endedAt !== null && typeof session.endedAt === 'number') return session
          const endedAt = Math.max(Date.now(), session.startedAt)
          return { ...session, endedAt, durationMs: Math.max(0, endedAt - session.startedAt) }
        })
      : []
    playtimeData = { sessions: loadedSessions }
  } catch { playtimeData = { sessions: [] } }
  return playtimeData
}
function persistPlaytimeData(): void {
  const snapshot = JSON.stringify(readPlaytimeData())
  playtimeWriteQueue = playtimeWriteQueue.then(async () => {
    const path = getPlaytimePath()
    const tempPath = `${path}.tmp`
    await writeFile(tempPath, snapshot, 'utf8')
    await rename(tempPath, path)
  }).catch(() => undefined)
}
function startPlaytimeSession(gameId: string, state: GameRuntimeState): void {
  if (activePlaytimeSessions.has(gameId)) return
  const session: PlaytimeSession = { id: `${gameId}-${state.startedAt}-${state.pid}`, gameId, exePath: state.exePath, startedAt: state.startedAt, endedAt: null, durationMs: 0 }
  activePlaytimeSessions.set(gameId, session)
  readPlaytimeData().sessions.push(session)
  persistPlaytimeData()
}
function finishPlaytimeSession(gameId: string, endedAt = Date.now()): void {
  const session = activePlaytimeSessions.get(gameId)
  if (!session) return
  session.endedAt = Math.max(endedAt, session.startedAt)
  session.durationMs = session.endedAt - session.startedAt
  activePlaytimeSessions.delete(gameId)
  persistPlaytimeData()
}

const MAX_LAUNCH_LOG_BYTES = 512 * 1024
let launchLogWriteQueue = Promise.resolve()
const MAX_DIAGNOSTIC_LOG_BYTES = 512 * 1024
let diagnosticLogWriteQueue = Promise.resolve()

function registerRuntime(gameId: string, state: GameRuntimeState): void {
  runtimeStates.set(gameId, state)
  startPlaytimeSession(gameId, state)
}

function clearRuntime(gameId: string, pid?: number): void {
  const current = runtimeStates.get(gameId)
  if (!current || pid === undefined || current.pid === pid) {
    runtimeStates.delete(gameId)
    finishPlaytimeSession(gameId)
  }
}

function getExecutableName(exePath: string | null | undefined): string | null {
  if (!exePath) return null
  const name = exePath.split(/[\\/]/).pop()?.trim()
  return name && /\.exe$/i.test(name) ? name : null
}

const MIHOYO_COMPANY_ID = 'miHoYo'

function shouldElevateGame(gameId: string, exePath: string): boolean {
  const game = GAME_REGISTRY[gameId]
  if (game?.company !== MIHOYO_COMPANY_ID) return false
  const executableName = getExecutableName(exePath)?.toLowerCase()
  if (!executableName) return false
  return game.exeNames.some(name => name.toLowerCase() === executableName)
}



function startRuntimeMonitor(): void {
  if (runtimeMonitorTimer) return
  runtimeMonitorTimer = setInterval(() => {
    for (const [gameId, state] of runtimeStates) {
      if (!platform.checkProcessRunningByPid(state.pid)) {
        runtimeStates.delete(gameId)
        finishPlaytimeSession(gameId)
        mainWindow?.webContents.send('game-runtime-stopped', gameId)
      }
    }
  }, 2000)
}

function stopRuntimeMonitor(): void {
  if (runtimeMonitorTimer) {
    clearInterval(runtimeMonitorTimer)
    runtimeMonitorTimer = null
  }
  for (const gameId of runtimeStates.keys()) finishPlaytimeSession(gameId)
  runtimeStates.clear()
}

function wait(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

async function trimLogIfNeeded(logPath: string, maxBytes: number): Promise<void> {
  const { size } = await stat(logPath)
  if (size <= maxBytes) return

  const fd = await import('fs/promises').then(m => m.open(logPath, 'r'))
  try {
    const readLen = Math.min(maxBytes, size)
    const startPos = size - readLen
    const buffer = Buffer.alloc(readLen)
    await fd.read(buffer, 0, readLen, startPos)
    // Decode from byte boundary; invalid trailing bytes become U+FFFD replacement char.
    // Then skip to first newline to discard any partial-line corruption.
    const content = buffer.toString('utf-8')
    const firstLineBreak = content.indexOf('\n')
    await writeFile(logPath, firstLineBreak >= 0 ? content.slice(firstLineBreak + 1) : content, 'utf-8')
  } finally {
    await fd.close()
  }
}

async function writeLaunchLog(entry: {
  gameId: string
  exePath: string
  args: string
  pid?: number
  success: boolean
  error?: string
  code?: LaunchErrorCode
  source?: 'window' | 'tray'
}): Promise<void> {
  launchLogWriteQueue = launchLogWriteQueue.then(async () => {
    try {
      const logPath = join(app.getPath('userData'), 'launch.log')
      await appendFile(logPath, `${JSON.stringify({ time: new Date().toISOString(), ...entry })}\n`, 'utf-8')
      await trimLogIfNeeded(logPath, MAX_LAUNCH_LOG_BYTES)
    } catch {
      // Logging must never block launching.
    }
  }).catch(() => undefined)
  await launchLogWriteQueue
}

async function writeDiagnosticLog(category: string, details: unknown): Promise<void> {
  diagnosticLogWriteQueue = diagnosticLogWriteQueue.then(async () => {
    try {
      const logPath = join(app.getPath('userData'), 'error.log')
      const normalized = details instanceof Error
        ? { name: details.name, message: details.message, stack: details.stack }
        : details
      await appendFile(logPath, `${JSON.stringify({
        time: new Date().toISOString(),
        category,
        details: normalized
      })}\n`, 'utf-8')
      await trimLogIfNeeded(logPath, MAX_DIAGNOSTIC_LOG_BYTES)
    } catch {
      // Diagnostics must never trigger another process-level failure.
    }
  }).catch(() => undefined)
  await diagnosticLogWriteQueue
}

function applyLoginItemSettings(settings: PersistedSettings): void {
  if (process.platform !== 'win32') return
  try {
    app.setLoginItemSettings({
      openAtLogin: settings.launchOnStartup === true,
      path: process.execPath,
      args: ['--hidden']
    })
  } catch {
    // Login item support is optional on some packaged/runtime environments.
  }
}

function getLaunchConfig(settings: PersistedSettings, gameId: string): {
  exePath: string | null
  args: string
  options: { popupWindow: boolean; useD3d12: boolean }
} {
  const presetName = settings.activePresets?.[gameId]
  const preset = presetName ? settings.launchPresets?.[gameId]?.[presetName] : null
  return {
    exePath: settings.customPaths?.[gameId] || null,
    args: preset?.args ?? settings.launchArgs?.[gameId] ?? '',
    options: preset?.options ?? settings.launchOptions?.[gameId] ?? { popupWindow: false, useD3d12: false }
  }
}

async function checkGameRunningByIdInternal(
  gameId: string,
  preferredExePath?: string,
  allowNameFallback = false
): Promise<{ running: boolean; pid?: number; startedAt?: number }> {
  const game = GAME_REGISTRY[gameId]
  if (!game) return { running: false }
  const tracked = runtimeStates.get(gameId)
  if (tracked) {
    if (platform.checkProcessRunningByPid(tracked.pid)) {
      return { running: true, pid: tracked.pid, startedAt: tracked.startedAt }
    }
    runtimeStates.delete(gameId)
  }
  const configuredPath = settingsStore.read().customPaths?.[gameId] || null
  const relocatedConfiguredPath = await resolveRelocatedGamePath(gameId, configuredPath)
  if (configuredPath && relocatedConfiguredPath && relocatedConfiguredPath !== configuredPath) await persistMigratedGamePath(gameId, configuredPath, relocatedConfiguredPath)
  const resolvedExePath = preferredExePath || relocatedConfiguredPath || (await detectGameExeEnhanced(gameId)).exePath
  if (resolvedExePath) {
    const result = await platform.checkProcessRunningByPath(resolvedExePath)
    if (result.running) {
      const state = {
        pid: result.pid ?? 0,
        startedAt: Date.now(),
        exePath: resolvedExePath,
        source: 'detected' as const
      }
      if (state.pid > 0) registerRuntime(gameId, state)
      return { ...result, startedAt: state.startedAt }
    }
    if (!allowNameFallback) return { running: false }
  }
  for (const exeName of game.exeNames) {
    const result = await platform.checkProcessRunning(exeName)
    if (result.running) {
      const state = {
        pid: result.pid ?? 0,
        startedAt: Date.now(),
        exePath: exeName,
        source: 'detected' as const
      }
      if (state.pid > 0) registerRuntime(gameId, state)
      return { ...result, startedAt: state.startedAt }
    }
  }
  return { running: false }
}



async function launchGameInternal(
  gameId: string,
  exePath: string | null,
  launchArgs: string = '',
  extraOptions?: { popupWindow?: boolean; useD3d12?: boolean },
  source: 'window' | 'tray' = 'window'
): Promise<LaunchResult> {
  const logResult = async (result: LaunchResult, gamePath = exePath || '') => {
    await writeLaunchLog({
      gameId,
      exePath: gamePath,
      args: launchArgs.trim(),
      success: result.success,
      error: result.error,
      code: result.code,
      source
    })
    return result
  }

  if (!isValidGameId(gameId)) {
    return logResult({ success: false, error: '无效的游戏 ID', code: 'invalid-game-id' })
  }
  if (launchInFlight.has(gameId)) {
    return logResult({ success: false, error: 'Game is already launching, please wait.', code: 'launch-in-progress' })
  }

  launchInFlight.add(gameId)
  try {
    const running = await checkGameRunningByIdInternal(gameId, exePath || undefined, true)
    if (running.running) {
      return logResult({
        success: false,
        error: '游戏已在运行',
        code: 'already-running',
        pid: running.pid,
        alreadyRunning: true
      })
    }

    let gamePath = exePath || (await detectGameExeEnhanced(gameId)).exePath
    if (gamePath && !existsSync(gamePath)) {
      const relocated = await resolveRelocatedGamePath(gameId, gamePath)
      if (relocated) {
        await persistMigratedGamePath(gameId, gamePath, relocated)
        gamePath = relocated
      }
    }
    if (!gamePath) {
      // Try registry as last resort.
      const regResult = await findGameViaRegistry(gameId)
      if (regResult) gamePath = regResult
    }
    if (!gamePath) {
      return logResult({ success: false, error: '未找到游戏路径，请先定位游戏', code: 'path-not-found' })
    }
    if (!existsSync(gamePath)) {
      return logResult({ success: false, error: 'The game path does not exist. Please locate the game again.', code: 'path-not-found' }, gamePath)
    }
    try {
      if (!statSync(gamePath).isFile()) {
        return logResult({ success: false, error: '选择的路径不是游戏可执行文件', code: 'path-invalid' }, gamePath)
      }
    } catch {
      return logResult({ success: false, error: 'Unable to read the game executable.', code: 'path-invalid' }, gamePath)
    }

    // Build enhanced launch args.
    let finalArgs = launchArgs || ''
    if (extraOptions?.popupWindow && !finalArgs.includes('-popupwindow')) {
      finalArgs += ' -popupwindow'
    }
    if (extraOptions?.useD3d12 && !finalArgs.includes('-use-d3d12')) {
      finalArgs += ' -use-d3d12'
    }

    // Match Starward's direct game launch: ShellExecute-style start,
    // executable directory as working directory, and runas for registered game executables.
    const result = await platform.launchGame(gamePath, finalArgs.trim(), shouldElevateGame(gameId, gamePath))
    if (!result.success) {
      const code: LaunchErrorCode = result.code === 'permission-denied' ? 'permission-denied' : 'launch-failed'
      const normalizedResult: LaunchResult = {
        success: false,
        error: result.error || 'Launch failed due to an unknown error',
        code
      }
      await writeLaunchLog({
        gameId,
        exePath: gamePath,
        args: finalArgs.trim(),
        success: false,
        error: normalizedResult.error,
        code,
        source
      })
      return normalizedResult
    }

    const startedAt = Date.now()
    const detectedAfterLaunch = result.pid
      ? null
      : await checkGameRunningByIdInternal(gameId, gamePath, true)
    const effectivePid = result.pid ?? detectedAfterLaunch?.pid
    if (effectivePid) {
      registerRuntime(gameId, {
        pid: effectivePid,
        startedAt: detectedAfterLaunch?.startedAt ?? startedAt,
        exePath: gamePath,
        source
      })
    }

    const normalizedResult: LaunchResult = {
      success: true,
      pid: effectivePid,
      startedAt: detectedAfterLaunch?.startedAt ?? startedAt
    }
    await writeLaunchLog({
      gameId,
      exePath: gamePath,
      args: finalArgs.trim(),
      pid: normalizedResult.pid,
      success: normalizedResult.success,
      error: normalizedResult.error,
      code: normalizedResult.code,
      source
    })
    if (source === 'window' && settingsStore.read().hideAfterLaunch === true) {
      mainWindow?.hide()
    }
    return normalizedResult
  } finally {
    launchInFlight.delete(gameId)
  }
}

async function launchGameFromTray(gameId: string): Promise<void> {
  const settings = settingsStore.read()
  const config = getLaunchConfig(settings, gameId)
  const result = await launchGameInternal(gameId, config.exePath, config.args, config.options, 'tray')
  if (result.alreadyRunning) {
    showMainWindow()
  } else if (!result.success) {
    dialog.showErrorBox('启动失败', `${result.error || '未知错误'}${result.code ? `\n错误码：${result.code}` : ''}`)
  }
}

ipcMain.handle('launch-game', async (_, gameId: string, exePath: string | null, launchArgs: string = '', extraOptions?: { popupWindow?: boolean; useD3d12?: boolean }) => {
  const safePath = typeof exePath === 'string' && exePath.trim() ? exePath : null
  const safeArgs = typeof launchArgs === 'string' ? launchArgs : ''
  const safeOptions = extraOptions && typeof extraOptions === 'object'
    ? {
        popupWindow: extraOptions.popupWindow === true,
        useD3d12: extraOptions.useD3d12 === true
      }
    : undefined
  return await launchGameInternal(gameId, safePath, safeArgs, safeOptions, 'window')
})

ipcMain.handle('check-game-running', async (_, exePath: string) => {
  if (typeof exePath !== 'string' || exePath.length === 0) return { running: false }
  return await platform.checkProcessRunningByPath(exePath)
})

ipcMain.handle('check-game-running-by-pid', (_, pid: number) => {
  if (typeof pid !== 'number' || isNaN(pid)) return { running: false }
  return { running: platform.checkProcessRunningByPid(pid) }
})

ipcMain.handle('check-game-running-by-id', async (_, gameId: string, exePath?: string) => {
  if (!isValidGameId(gameId)) return { running: false }
  return await checkGameRunningByIdInternal(gameId, typeof exePath === 'string' && exePath ? exePath : undefined, true)
})

ipcMain.handle('kill-game', async (_, gameId: string, pid: number | null) => {
  if (!isValidGameId(gameId)) return { success: false }
  const game = GAME_REGISTRY[gameId]
  if (!game) return { success: false }

  const tracked = runtimeStates.get(gameId)
  const settings = settingsStore.read()
  const configuredPath = settings.customPaths?.[gameId] || null
  const detectedPath = configuredPath
    ? null
    : (await detectGameExeEnhanced(gameId)).exePath
  const candidatePaths = [...new Set(
    [configuredPath, detectedPath, tracked?.exePath]
      .filter((value): value is string => typeof value === 'string' && /[\\/]/.test(value))
  )]
  const candidateNames = [...new Set([
    ...game.exeNames,
    ...candidatePaths.map(getExecutableName)
  ].filter((value): value is string => !!value))]

  const runningCandidates: Array<{ pid: number; exeName?: string }> = []
  const seenPids = new Set<number>()
  const addCandidate = (candidatePid: number | undefined, exeName?: string) => {
    if (!candidatePid || !Number.isInteger(candidatePid) || candidatePid <= 0 || seenPids.has(candidatePid)) return
    seenPids.add(candidatePid)
    runningCandidates.push({ pid: candidatePid, exeName })
  }

  // Prefer the PID already tracked by the launcher. This avoids a slow process
  // discovery pass before the user's stop request is acted on.
  addCandidate(pid ?? undefined, getExecutableName(tracked?.exePath) ?? undefined)
  addCandidate(tracked?.pid, getExecutableName(tracked?.exePath) ?? undefined)

  const waitForGameStop = async (): Promise<boolean> => {
    const deadline = Date.now() + 3000
    while (Date.now() < deadline) {
      let stillRunning = false
      for (const candidate of runningCandidates) {
        if (platform.checkProcessRunningByPid(candidate.pid)) {
          stillRunning = true
          break
        }
      }
      if (!stillRunning) {
        for (const exePath of candidatePaths) {
          const status = await platform.checkProcessRunningByPath(exePath)
          if (status.running) {
            stillRunning = true
            break
          }
        }
      }
      if (!stillRunning) {
        for (const exeName of candidateNames) {
          const status = await platform.checkProcessRunning(exeName)
          if (status.running) {
            stillRunning = true
            break
          }
        }
      }
      if (!stillRunning) return true
      await wait(200)
    }
    return false
  }

  const stopCandidate = async (candidate: { pid: number; exeName?: string }): Promise<boolean> => {
    if (!platform.checkProcessRunningByPid(candidate.pid)) return false
    const killed = await platform.killProcess(candidate.pid, candidate.exeName)
    return killed && await waitForGameStop()
  }

  for (const candidate of runningCandidates) {
    if (await stopCandidate(candidate)) {
      clearRuntime(gameId)
      return { success: true }
    }
  }

  // Discover processes only after the known PID path fails. These probes are
  // intentionally deduplicated because CIM/tasklist calls are comparatively expensive.
  for (const exePath of candidatePaths) {
    const status = await platform.checkProcessRunningByPath(exePath)
    addCandidate(status.pid, getExecutableName(exePath) ?? undefined)
  }
  for (const exeName of candidateNames) {
    const status = await platform.checkProcessRunning(exeName)
    addCandidate(status.pid, exeName)
  }

  for (const candidate of runningCandidates) {
    if (await stopCandidate(candidate)) {
      clearRuntime(gameId)
      return { success: true }
    }
  }

  // The process may have appeared after the initial lookup, or the original
  // PID may have belonged to a launcher that exited during startup.
  for (const exeName of candidateNames) {
    const killed = await platform.killProcess(null, exeName)
    if (killed && await waitForGameStop()) {
      clearRuntime(gameId)
      return { success: true }
    }
  }

  if (await waitForGameStop()) {
    clearRuntime(gameId)
    return { success: true }
  }

  return { success: false }
})

ipcMain.handle('get-game-path', async (_, gameId: string) => {
  if (!isValidGameId(gameId)) return null
  return (await detectGameExeEnhanced(gameId)).exePath
})

ipcMain.handle('validate-game-path', (_, exePath: string) => {
  if (typeof exePath !== 'string' || exePath.length === 0 || !existsSync(exePath)) return false
  try {
    if (!statSync(exePath).isFile()) return false
    accessSync(exePath, constants.R_OK)
    return true
  } catch {
    return false
  }
})

// ─── Registry-based detection IPC ───────────────────────────────────────────

ipcMain.handle('detect-game-via-registry', async (_, gameId: string) => {
  if (!isValidGameId(gameId)) return null
  return await findGameViaRegistry(gameId)
})

ipcMain.handle('detect-game-server', async (_, gameId: string, exePath: string) => {
  if (!isValidGameId(gameId) || typeof exePath !== 'string') return null
  return await detectGameServer(gameId, exePath)
})

ipcMain.handle('get-game-version', async (_, exePath: string) => {
  if (typeof exePath !== 'string') return null
  return await getGameVersion(exePath)
})

function getPlaytimeSnapshot(): PlaytimeSession[] {
  const nowValue = Date.now()
  return readPlaytimeData().sessions.map(session => {
    if (session.endedAt !== null) return { ...session }
    return { ...session, endedAt: nowValue, durationMs: Math.max(0, nowValue - session.startedAt) }
  })
}

ipcMain.handle('get-playtime-sessions', (_, gameId?: string, limit = 100) => {
  const requestedLimit = Number.isFinite(limit) ? Math.floor(limit) : 100
  const sessions = getPlaytimeSnapshot()
    .filter(session => !gameId || session.gameId === gameId)
    .sort((a, b) => b.startedAt - a.startedAt)
  return requestedLimit <= 0 ? sessions : sessions.slice(0, Math.min(5000, requestedLimit))
})

ipcMain.handle('get-playtime-summary', (_, gameId?: string) => {
  const nowDate = new Date()
  const todayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime()
  const weekStartDate = new Date(todayStart)
  const day = weekStartDate.getDay() || 7
  weekStartDate.setDate(weekStartDate.getDate() - day + 1)
  const weekStart = weekStartDate.getTime()
  const sessions = getPlaytimeSnapshot().filter(session => !gameId || session.gameId === gameId)
  const totalMs = sessions.reduce((sum, session) => sum + session.durationMs, 0)
  const todayMs = sessions.reduce((sum, session) => sum + Math.max(0, session.endedAt! - Math.max(session.startedAt, todayStart)), 0)
  const weekMs = sessions.reduce((sum, session) => sum + Math.max(0, session.endedAt! - Math.max(session.startedAt, weekStart)), 0)
  return { totalMs, todayMs, weekMs, lastPlayedAt: sessions.reduce((latest, session) => Math.max(latest, session.startedAt), 0) || null }
})

ipcMain.handle('check-game-update', async (_, gameId: string, exePath?: string) => {
  if (!isValidGameId(gameId)) return { supported: false, checkedAt: new Date().toISOString(), localVersion: null, remoteVersion: null, updateAvailable: false, error: 'invalid-game-id' } satisfies GameUpdateCheckResult
  let path = typeof exePath === 'string' && exePath ? exePath : (await detectGameExeEnhanced(gameId)).exePath
  if (path) {
    const relocated = await resolveRelocatedGamePath(gameId, path)
    if (relocated && relocated !== path) {
      await persistMigratedGamePath(gameId, path, relocated)
      path = relocated
    }
  }
  const server = path ? await detectGameServer(gameId, path) : null
  return await checkGameUpdate(gameId, path, server)
})

async function performGameMaintenance(gameId: string, action: 'update' | 'repair' | 'reinstall', exePath?: string, preferredServer?: string | null, providedTargetDir?: string | null): Promise<GameMaintenanceResult> {
  if (!isValidGameId(gameId)) return { success: false, action, message: 'invalid-game-id', error: 'invalid-game-id' }
  const game = GAME_REGISTRY[gameId]
  let currentPath = typeof exePath === 'string' && exePath ? exePath : (await detectGameExeEnhanced(gameId)).exePath
  if (currentPath) {
    const relocated = await resolveRelocatedGamePath(gameId, currentPath)
    if (relocated && relocated !== currentPath) {
      await persistMigratedGamePath(gameId, currentPath, relocated)
      currentPath = relocated
    }
  }
  const running = await checkGameRunningByIdInternal(gameId, currentPath || undefined, true)
  if (running.running) return { success: false, action, message: '\u8bf7\u5148\u9000\u51fa\u6e38\u620f\u518d\u6267\u884c\u7ef4\u62a4\u64cd\u4f5c', error: 'already-running' }
  let targetDir = providedTargetDir || (currentPath ? dirname(currentPath) : null)
  if (!targetDir && action === 'reinstall') {
    const defaultPath = await getDefaultMaintenanceTarget(gameId)
    const result = await dialog.showOpenDialog({
      title: '\u9009\u62e9\u91cd\u88c5\u76ee\u6807\u6587\u4ef6\u5939',
      defaultPath,
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || !result.filePaths[0]) return { success: false, action, message: '\u5df2\u53d6\u6d88\u91cd\u88c5' }
    targetDir = result.filePaths[0]
    try {
      const entries = readdirSync(targetDir)
      if (entries.length > 0) {
        const confirm = await dialog.showMessageBox({ type: 'warning', buttons: ['\u53d6\u6d88', '\u7ee7\u7eed'], defaultId: 0, cancelId: 0, title: '\u91cd\u88c5\u6e38\u620f', message: '\u76ee\u6807\u6587\u4ef6\u5939\u4e0d\u662f\u7a7a\u7684', detail: '\u7ee7\u7eed\u4f1a\u8986\u76d6\u540c\u540d\u6587\u4ef6\uff0c\u4f46\u4e0d\u4f1a\u81ea\u52a8\u5220\u9664\u5176\u4ed6\u6587\u4ef6\u3002' })
        if (confirm.response !== 1) return { success: false, action, message: '\u5df2\u53d6\u6d88\u91cd\u88c5' }
      }
    } catch { /* folder can be created by the installer */ }
  }
  if (!targetDir) return { success: false, action, message: action === 'reinstall' ? '\u672a\u9009\u62e9\u91cd\u88c5\u76ee\u5f55' : '\u672a\u627e\u5230\u6e38\u620f\u76ee\u5f55', error: 'path-not-found' }
  const server = preferredServer || (currentPath ? await detectGameServer(gameId, currentPath) : null)
  const result = await installGamePackage(
    gameId,
    targetDir,
    game.exeNames,
    server,
    action,
    progress => mainWindow?.webContents.send('game-maintenance-progress', { gameId, action, progress })
  )
  if (result.success && result.gamePath) {
    const settings = settingsStore.read()
    await settingsStore.save(JSON.stringify({ ...settings, customPaths: { ...(settings.customPaths || {}), [gameId]: result.gamePath } }))
    companiesCache = null
    gamePathCache.clear()
    mainWindow?.webContents.send('companies-updated', await detectCompanies())
  }
  return result
}

ipcMain.handle('install-game', async (_, gameId: string, server?: string | null, targetDir?: string | null) => performGameMaintenance(gameId, 'reinstall', undefined, typeof server === 'string' ? server : null, typeof targetDir === 'string' ? targetDir : null))
ipcMain.handle('update-game', async (_, gameId: string, exePath?: string) => performGameMaintenance(gameId, 'update', exePath))
ipcMain.handle('repair-game', async (_, gameId: string, exePath?: string) => performGameMaintenance(gameId, 'repair', exePath))
ipcMain.handle('reinstall-game', async (_, gameId: string, exePath?: string) => performGameMaintenance(gameId, 'reinstall', exePath))

async function performGameUninstall(gameId: string, exePath?: string): Promise<GameUninstallResult> {
  if (!isValidGameId(gameId)) return { success: false, message: 'invalid-game-id', error: 'invalid-game-id' }
  if (hasActiveDownload()) return { success: false, message: '\u5df2\u6709\u5176\u4ed6\u6e38\u620f\u7ef4\u62a4\u4efb\u52a1\u6b63\u5728\u8fdb\u884c\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5', error: 'maintenance-busy' }

  const game = GAME_REGISTRY[gameId]
  let currentPath = typeof exePath === 'string' && exePath ? exePath : (await detectGameExeEnhanced(gameId)).exePath
  if (currentPath) {
    const relocated = await resolveRelocatedGamePath(gameId, currentPath)
    if (relocated && relocated !== currentPath) {
      await persistMigratedGamePath(gameId, currentPath, relocated)
      currentPath = relocated
    }
  }
  if (!currentPath) return { success: false, message: '\u672a\u627e\u5230\u6e38\u620f\u5b89\u88c5\u8def\u5f84\uff0c\u8bf7\u5148\u91cd\u65b0\u5b9a\u4f4d\u6e38\u620f', error: 'path-not-found' }

  const running = await checkGameRunningByIdInternal(gameId, currentPath, true)
  if (running.running) return { success: false, message: '\u8bf7\u5148\u9000\u51fa\u6e38\u620f\u518d\u6267\u884c\u5378\u8f7d\u64cd\u4f5c', error: 'already-running' }

  const result = await uninstallGamePackage(gameId, dirname(currentPath), game.exeNames)
  if (!result.success) return result

  const settings = settingsStore.read()
  const customPaths = { ...(settings.customPaths || {}) }
  delete customPaths[gameId]
  await settingsStore.save(JSON.stringify({ ...settings, customPaths }))
  companiesCache = null
  gamePathCache.delete(gameId)
  gamePathRequests.delete(gameId)
  gameDetailsCache.delete(gameId)
  gameDetailsRequests.delete(gameId)
  mainWindow?.webContents.send('companies-updated', await detectCompanies())
  return result
}

ipcMain.handle('uninstall-game', async (_, gameId: string, exePath?: string) => performGameUninstall(gameId, exePath))

// Download control
ipcMain.handle('get-disk-space', async (_, dirPath: string) => {
  return await getDiskSpace(dirPath)
})
ipcMain.handle('pause-download', async () => pauseDownload())
ipcMain.handle('resume-download', async () => resumeDownload())
ipcMain.handle('cancel-download', async () => cancelDownload())

// Settings persistence
ipcMain.handle('open-media-dialog', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'Background Image', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }]
  })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle('get-media-url', (_, filePath: string) => {
  if (typeof filePath !== 'string' || !filePath.trim()) return null
  return pathToFileURL(filePath).toString()
})

ipcMain.handle('open-file-dialog', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'Game Executable', extensions: ['exe'] }]
  })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle('open-folder-dialog', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory']
  })
  return result.canceled ? null : result.filePaths[0]
})

function scanFolderForExe(gameId: string, folderPath: string): string | null {
  const game = GAME_REGISTRY[gameId]
  if (!game) return null

  const exeNames = new Set(game.exeNames.map(name => name.toLowerCase()))
  const checked = new Set<string>()
  const queue: Array<{ dir: string; depth: number }> = [{ dir: folderPath, depth: 0 }]
  const ignoredDirectories = new Set(['node_modules', '.git', 'cache', 'caches', 'temp', 'tmp', '$recycle.bin', 'system volume information'])

  while (queue.length > 0) {
    const current = queue.shift()!
    const normalizedDir = current.dir.toLowerCase()
    if (checked.has(normalizedDir) || current.depth > 5) continue
    checked.add(normalizedDir)

    let entries
    try {
      entries = readdirSync(current.dir, { withFileTypes: true })
    } catch {
      continue
    }

    for (const entry of entries) {
      if (entry.isFile() && exeNames.has(entry.name.toLowerCase())) {
        return join(current.dir, entry.name)
      }
    }

    if (current.depth >= 5) continue
    for (const entry of entries) {
      if (!entry.isDirectory() || ignoredDirectories.has(entry.name.toLowerCase())) continue
      queue.push({ dir: join(current.dir, entry.name), depth: current.depth + 1 })
    }
  }

  return null
}

ipcMain.handle('scan-folder-for-exe', (_, gameId: string, folderPath: string) => {
  if (!isValidGameId(gameId) || typeof folderPath !== 'string' || folderPath.length === 0) return null
  return scanFolderForExe(gameId, folderPath)
})

ipcMain.handle('save-settings', async (_, settings: string) => {
  if (typeof settings !== 'string') return false
  try {
    const parsed = await settingsStore.save(settings)
    applyLoginItemSettings(parsed)
    scheduleTrayMenuRefresh()
    return true
  } catch {
    return false
  }
})

ipcMain.handle('load-settings', () => settingsStore.loadRaw())

ipcMain.handle('get-launch-logs', async (_, limit: number = 80): Promise<LaunchLogEntry[]> => {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit) || 80))
  try {
    const logPath = join(app.getPath('userData'), 'launch.log')
    const content = await readFile(logPath, 'utf-8')
    const entries: LaunchLogEntry[] = []
    for (const line of content.split(/\r?\n/).filter(Boolean).slice(-safeLimit)) {
      try {
        const parsed = JSON.parse(line) as LaunchLogEntry
        if (parsed && typeof parsed.time === 'string' && typeof parsed.gameId === 'string') {
          entries.push(parsed)
        }
      } catch {
        // Ignore a partially written or malformed line.
      }
    }
    return entries.reverse()
  } catch {
    return []
  }
})

// ─── Game Assets (icons + backgrounds) ──────────────────────────────────────

interface GameBackgroundColors {
  icon: string
  gradient: string
  cssClass: string
}

const GAME_BACKGROUNDS: Record<string, GameBackgroundColors> = {
  honkai3:         { icon: '#ff6b35', gradient: 'linear-gradient(135deg, #1a0a00 0%, #2d1810 50%, #0a0a0f 100%)', cssClass: 'honkai3' },
  genshin:         { icon: '#ff8f65', gradient: 'linear-gradient(135deg, #1a1200 0%, #2d2010 50%, #0a0a0f 100%)', cssClass: 'genshin' },
  starrail:        { icon: '#ffcc80', gradient: 'linear-gradient(135deg, #1a1500 0%, #2d2510 50%, #0a0a0f 100%)', cssClass: 'starrail' },
  zzz:             { icon: '#ff9800', gradient: 'linear-gradient(135deg, #1a1000 0%, #2d1a08 50%, #0a0a0f 100%)', cssClass: 'zzz' },
  punishing:       { icon: '#4dd0e1', gradient: 'linear-gradient(135deg, #001a1a 0%, #0d2d2d 50%, #0a0a0f 100%)', cssClass: 'punishing' },
  wutheringwaves:  { icon: '#00bcd4', gradient: 'linear-gradient(135deg, #001a2a 0%, #0d2040 50%, #0a0a0f 100%)', cssClass: 'wutheringwaves' },
  arknights:       { icon: '#69f0ae', gradient: 'linear-gradient(135deg, #001a0a 0%, #0d2d1a 50%, #0a0a0f 100%)', cssClass: 'arknights' },
  endfield:        { icon: '#00c853', gradient: 'linear-gradient(135deg, #0a1a00 0%, #1a2d0a 50%, #0a0a0f 100%)', cssClass: 'endfield' }
}

const ASSET_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.svg']
const VIDEO_EXTENSIONS = ['.mp4', '.webm']

function loadGameIcon(gameId: string): string | null {
  const iconDir = resolveResourceDir('icons')
  if (!iconDir) return null
  const ext = ASSET_EXTENSIONS.find(e => existsSync(join(iconDir, `${gameId}${e}`)))
  if (!ext) return null
  return toFileUrl(join(iconDir, `${gameId}${ext}`))
}

function resolveResourcePath(...segments: string[]): string | null {
  const cacheKey = segments.join('\0')
  if (resourcePathCache.has(cacheKey)) return resourcePathCache.get(cacheKey) || null

  const candidates = [
    join(app.getAppPath(), 'resources', ...segments),
    join(process.resourcesPath || '', ...segments),
    join(__dirname, '..', '..', 'resources', ...segments)
  ]
  for (const p of candidates) {
    try {
      if (existsSync(p)) {
        resourcePathCache.set(cacheKey, p)
        return p
      }
    } catch { /* try next */ }
  }
  resourcePathCache.set(cacheKey, null)
  return null
}

function toFileUrl(absolutePath: string): string {
  return pathToFileURL(absolutePath).toString()
}

function resolveResourceDir(...segments: string[]): string | null {
  const p = resolveResourcePath(...segments)
  if (!p) return null
  try { if (existsSync(p)) return p } catch { /* ignore */ }
  return null
}

function getGameBackgroundDir(gameId: string): string | null {
  const companyId = GAME_REGISTRY[gameId]?.company.toLowerCase()
  return companyId ? resolveResourceDir('backgrounds', companyId) : null
}

function loadBackgroundImagePath(gameId: string): string | null {
  const bgDir = getGameBackgroundDir(gameId)
  if (!bgDir) return null
  const ext = ASSET_EXTENSIONS.find(extension => existsSync(join(bgDir, gameId + extension)))
  return ext ? toFileUrl(join(bgDir, gameId + ext)) : null
}

function loadBackgroundVideoPath(gameId: string): string | null {
  const companyId = GAME_REGISTRY[gameId]?.company.toLowerCase()
  if (!companyId) return null
  const videoDir = resolveResourceDir('backgrounds', companyId, 'video')
  if (!videoDir) return null
  const ext = VIDEO_EXTENSIONS.find(extension => existsSync(join(videoDir, gameId + extension)))
  return ext ? toFileUrl(join(videoDir, gameId + ext)) : null
}

function buildGameAssets(gameId: string) {
  const bg = GAME_BACKGROUNDS[gameId]
  if (!bg) return null
  return {
    iconUrl: loadGameIcon(gameId),
    background: bg.gradient,
    backgroundUrl: loadBackgroundImagePath(gameId),
    backgroundVideoUrl: loadBackgroundVideoPath(gameId),
    iconColor: bg.icon,
    cssClass: bg.cssClass
  }
}

ipcMain.handle('get-game-assets', (_, gameId: string) => {
  if (typeof gameId !== 'string') return null
  if (!gameAssetsCache.has(gameId)) {
    gameAssetsCache.set(gameId, buildGameAssets(gameId))
  }
  return gameAssetsCache.get(gameId) || null
})

ipcMain.handle('get-app-logs', async (_, limit?: number) => {
  return await logger.getRecent(limit ?? 500)
})



