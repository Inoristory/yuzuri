import { access, readFile, stat } from 'fs/promises'
import { existsSync, readFileSync, readdir } from 'fs'
import { execFile } from 'child_process'
import { dirname, join, relative, parse as parsePath } from 'path'
import { app } from 'electron'
import { performance } from 'perf_hooks'
import * as platform from './platform'
import { mainWindow } from './state'
import { settingsStore } from './settings'
import { writeDiagnosticLog } from './log'
import { clearGameAssetsCache, clearResourceCache } from './assets'
import type { PersistedSettings } from './settings-store'
import { SCAN_SUBDIRS, REGISTRY_CACHE_TTL, COMPANIES_CACHE_TTL, GAME_PATH_CACHE_TTL, GAME_DETAILS_CACHE_TTL, MIHOYO_COMPANY_ID } from '../shared/constants'

export interface GameInfo {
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

export interface ServerDef {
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

export interface CompanyInfo {
  id: string
  name: string
  nameEn: string
  games: GameInfo[]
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

export interface LaunchResult {
  success: boolean
  error?: string
  code?: LaunchErrorCode
  pid?: number
  startedAt?: number
  alreadyRunning?: boolean
}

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

export const MIHOYO_COMPANY_ID = 'miHoYo'

let DRIVES: string[] = []
export let GAME_REGISTRY: Record<string, GameRegistryEntry> = {}
export let COMPANY_CONFIG: Record<string, { name: string; nameEn: string }> = {}
export let GAMES_BY_COMPANY: Record<string, Array<[string, GameRegistryEntry]>> = {}

let companiesCache: { timestamp: number; data: CompanyInfo[] } | null = null
const gamePathCache = new Map<string, {
  timestamp: number
  result: { exePath: string | null; detectedVia: 'registry' | 'scan' | 'custom' | null }
}>()
const gamePathRequests = new Map<string, Promise<{ exePath: string | null; detectedVia: 'registry' | 'scan' | 'custom' | null }>>()
let companiesRequest: Promise<CompanyInfo[]> | null = null
const gameDetailsCache = new Map<string, {
  timestamp: number
  result: { server: string | null; version: string | null }
}>()
const gameDetailsRequests = new Map<string, Promise<{ server: string | null; version: string | null }>>()
const registryCache = new Map<string, { timestamp: number; value: string | null }>()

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

export function loadGameRegistry(): void {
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
  clearResourceCache()
  clearGameAssetsCache()
  gameDetailsCache.clear()
  gameDetailsRequests.clear()
  registryCache.clear()
}

// --- Registry-based Game Detection ---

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

function parseRegDefaultValue(output: string): string | null {
  const lines = output.split('\n')
  for (const line of lines) {
    const trimmed = line.trim()
    const match = trimmed.match(/(?:\(Default\)|\(\u9ed8\u8ba4\))\s+REG_\w+\s+(.+)/i)
    if (match) {
      return match[1].trim()
    }
  }
  return null
}

export async function findGameViaRegistry(gameId: string): Promise<string | null> {
  const game = GAME_REGISTRY[gameId]
  if (!game || !game.registryKeys || game.registryKeys.length === 0) return null

  const installPaths = await Promise.all(game.registryKeys.map(regKey => queryRegistry(regKey)))
  for (const installPath of installPaths) {
    if (installPath && existsSync(installPath)) {
      for (const exeName of game.exeNames) {
        const exePath = join(installPath, exeName)
        if (existsSync(exePath)) return exePath
      }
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

// --- INI Parsing ---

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

// --- Server & Version Detection ---

export async function detectGameServer(gameId: string, exePath: string): Promise<string | null> {
  const game = GAME_REGISTRY[gameId]
  if (!game || game.servers.length <= 1) {
    return game?.servers?.[0]?.id || null
  }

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

  if (game.registryKeys && game.registryKeys.length > 0) {
    for (const regKey of game.registryKeys) {
      if (regKey.includes('Cognosphere')) return 'global'
    }
  }

  const exeName = exePath.split('\\').pop() || ''
  if (exeName.toLowerCase() === 'yuanshen.exe') return 'cn'
  if (exeName.toLowerCase() === 'genshinimpact.exe') return 'global'

  return game.servers[0]?.id || null
}

export async function getGameVersion(exePath: string, configIniPaths?: string[]): Promise<string | null> {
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

// --- Enhanced Game Detection ---

export async function detectGameExeEnhanced(gameId: string): Promise<{ exePath: string | null; detectedVia: 'registry' | 'scan' | 'custom' | null }> {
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

export async function persistMigratedGamePath(gameId: string, oldPath: string, newPath: string): Promise<void> {
  try {
    const settings = settingsStore.read()
    const customPaths = { ...(settings.customPaths || {}), [gameId]: newPath }
    await settingsStore.save(JSON.stringify({ ...settings, customPaths }))
    mainWindow?.webContents.send('game-path-migrated', { gameId, oldPath, newPath })
  } catch (error) {
    void writeDiagnosticLog('game-path-migration-failed', { gameId, oldPath, newPath, error: String(error) })
  }
}

export async function resolveRelocatedGamePath(gameId: string, configuredPath: string | null | undefined): Promise<string | null> {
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

export async function detectCompanies(): Promise<CompanyInfo[]> {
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

export function buildCompanySkeleton(): CompanyInfo[] {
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

export function startCompaniesDetection(): void {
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

export function getCompaniesCached(): CompanyInfo[] | null {
  return companiesCache?.data || null
}

export function invalidateCompaniesCache(): void {
  companiesCache = null
  gamePathCache.clear()
  gamePathRequests.clear()
  gameDetailsCache.clear()
  gameDetailsRequests.clear()
}

export function invalidateGamePathCache(gameId: string): void {
  gamePathCache.delete(gameId)
  gamePathRequests.delete(gameId)
  gameDetailsCache.delete(gameId)
  gameDetailsRequests.delete(gameId)
}

export function isValidGameId(gameId: unknown): gameId is string {
  return typeof gameId === 'string' && !!GAME_REGISTRY[gameId]
}

export function getExecutableName(exePath: string | null | undefined): string | null {
  if (!exePath) return null
  const name = exePath.split(/[\\/]/).pop()?.trim()
  return name && /\.exe$/i.test(name) ? name : null
}

export function shouldElevateGame(gameId: string, exePath: string): boolean {
  const game = GAME_REGISTRY[gameId]
  if (game?.company !== MIHOYO_COMPANY_ID) return false
  const executableName = getExecutableName(exePath)?.toLowerCase()
  if (!executableName) return false
  return game.exeNames.some(name => name.toLowerCase() === executableName)
}

export function getLaunchConfig(settings: PersistedSettings, gameId: string): {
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

export async function scanFolderForExe(gameId: string, folderPath: string): Promise<string | null> {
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
      entries = await readdir(current.dir, { withFileTypes: true })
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

export function applyLoginItemSettings(settings: PersistedSettings): void {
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


