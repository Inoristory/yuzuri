import { app } from 'electron'
import { lstat, readFile, readdir, rm, stat } from 'fs/promises'
import { dirname, join, parse, resolve } from 'path'
import { logger } from './logger'
import { settingsStore } from './settings'
import { SophonDownloader, DownloadProgress } from './sophon-download'
import { GAME_META, UPDATE_CACHE_TTL, EXE_SEARCH_MAX_DEPTH, UNINSTALL_MAX_RETRIES, UNINSTALL_RETRY_DELAY } from '../shared/constants'

const updateCache = new Map<string, { timestamp: number; result: GameUpdateCheckResult }>()
const updateRequests = new Map<string, Promise<GameUpdateCheckResult>>()

let activeDownloader: SophonDownloader | null = null

export interface GameUpdateCheckResult {
  supported: boolean
  checkedAt: string
  localVersion: string | null
  remoteVersion: string | null
  updateAvailable: boolean
  downloadSize?: number
  error?: string
}

export interface GameMaintenanceResult {
  success: boolean
  action: 'update' | 'repair' | 'reinstall'
  gamePath?: string
  version?: string | null
  message: string
  error?: string
}

export interface GameUninstallResult {
  success: boolean
  removedPath?: string
  message: string
  error?: string
}

export function compareVersions(left: string | null, right: string | null): number {
  if (!left || !right) return 0
  const parse = (value: string) => value.match(/\d+/g)?.map(Number) || []
  const a = parse(left)
  const b = parse(right)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] || 0) - (b[i] || 0)
    if (diff !== 0) return diff
  }
  return left.localeCompare(right)
}

async function getLocalVersion(exePath: string | null): Promise<string | null> {
  if (!exePath) return null
  try {
    const configPath = join(dirname(exePath), 'config.ini')
    const content = await readFile(configPath, 'utf8')
    const match = content.match(/^\s*game_version\s*=\s*([^\r\n#;]+)/im)
    return match?.[1]?.trim() || null
  } catch {
    return null
  }
}

export async function checkGameUpdate(gameId: string, exePath: string | null, server: string | null): Promise<GameUpdateCheckResult> {
  const checkedAt = new Date().toISOString()
  const localVersion = await getLocalVersion(exePath)
  if (!GAME_META[gameId]) {
    return { supported: false, checkedAt, localVersion, remoteVersion: null, updateAvailable: false, error: '\u8be5\u6e38\u620f\u6682\u672a\u63a5\u5165\u7c73\u54c8\u6e38\u66f4\u65b0\u63a5\u53e3' }
  }
  const cacheKey = `${gameId}|${server || 'unknown'}|${localVersion || 'unknown'}`
  const cached = updateCache.get(cacheKey)
  if (cached && Date.now() - cached.timestamp < UPDATE_CACHE_TTL) return { ...cached.result, checkedAt }
  const existing = updateRequests.get(cacheKey)
  if (existing) return existing
  const request = (async () => {
    try {
      const downloader = new SophonDownloader(gameId, server, '')
      const branch = await downloader.fetchBranches()
      const remoteVersion = branch.main.tag
      const build = await downloader.fetchChunkBuild()
      let totalSize = 0
      for (const m of build.manifests) {
        if (m.stats?.compressed_size) totalSize += Number(m.stats.compressed_size)
      }
      const checked: GameUpdateCheckResult = {
        supported: true,
        checkedAt: new Date().toISOString(),
        localVersion,
        remoteVersion,
        updateAvailable: !!remoteVersion && (!localVersion || compareVersions(remoteVersion, localVersion) > 0),
        downloadSize: totalSize || undefined,
      }
      updateCache.set(cacheKey, { timestamp: Date.now(), result: checked })
      return checked
    } catch (error) {
      const checked: GameUpdateCheckResult = {
        supported: true,
        checkedAt: new Date().toISOString(),
        localVersion,
        remoteVersion: null,
        updateAvailable: false,
        error: error instanceof Error ? error.message : String(error)
      }
      updateCache.set(cacheKey, { timestamp: Date.now(), result: checked })
      return checked
    }
  })().finally(() => {
    if (updateRequests.get(cacheKey) === request) updateRequests.delete(cacheKey)
  })
  updateRequests.set(cacheKey, request)
  return request
}

export async function installGamePackage(
  gameId: string,
  targetDir: string,
  exeNames: string[],
  server: string | null,
  action: 'update' | 'repair' | 'reinstall',
  onProgress?: (progress: DownloadProgress) => void
): Promise<GameMaintenanceResult> {
  if (activeDownloader) {
    return { success: false, action, message: '\u5df2\u6709\u5176\u4ed6\u6e38\u620f\u7ef4\u62a4\u4efb\u52a1\u6b63\u5728\u8fdb\u884c\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5', error: 'maintenance-busy' }
  }

  const targetStat = await stat(targetDir).catch(() => null)
  if (action === 'reinstall' && targetStat && targetStat.isFile()) {
    return { success: false, action, message: '\u91cd\u88c5\u76ee\u6807\u5fc5\u987b\u662f\u6587\u4ef6\u5939', error: '\u91cd\u88c5\u76ee\u6807\u5fc5\u987b\u662f\u6587\u4ef6\u5939' }
  }

  const settings = settingsStore.read()
  const speedLimitKb = typeof settings.downloadSpeedLimit === 'number' ? settings.downloadSpeedLimit : 0
  const downloader = new SophonDownloader(gameId, server, targetDir, [], { speedLimitBytesPerSecond: speedLimitKb > 0 ? speedLimitKb * 1024 : 0, verifyFiles: settings.autoVerifyDownloads !== false })
  activeDownloader = downloader
  try {
    logger.info('maintenance', `\u5f00\u59cb\u5b89\u88c5/\u66f4\u65b0: gameId=${gameId}, target=${targetDir}, server=${server}`)
    await downloader.downloadAll(progress => {
      onProgress?.(progress)
    })
    const gamePath = await findExe(targetDir, exeNames)
    activeDownloader = null
    if (!gamePath) {
      return { success: true, action, version: downloader.getBranchTag(), message: '\u6587\u4ef6\u4e0b\u8f7d\u5b8c\u6210\uff0c\u4f46\u672a\u627e\u5230\u6e38\u620f\u4e3b\u7a0b\u5e8f' }
    }
    return { success: true, action, gamePath, version: downloader.getBranchTag(), message: action === 'repair' ? '\u6e38\u620f\u6587\u4ef6\u5df2\u4fee\u590d' : '\u6e38\u620f\u5df2\u5b89\u88c5' }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    activeDownloader = null
    logger.error('maintenance', `\u6e38\u620f\u5b89\u88c5\u5931\u8d25: ${message}`)
    return { success: false, action, message, error: message }
  }
}

export function pauseDownload(): boolean {
  if (activeDownloader && !activeDownloader.isCancelled) {
    activeDownloader.pause()
    return true
  }
  return false
}

export function resumeDownload(): boolean {
  if (activeDownloader && !activeDownloader.isCancelled) {
    activeDownloader.resume()
    return true
  }
  return false
}

export function cancelDownload(): boolean {
  if (activeDownloader && !activeDownloader.isCancelled) {
    activeDownloader.cancel()
    return true
  }
  return false
}

export function hasActiveDownload(): boolean {
  return activeDownloader !== null && !activeDownloader.isCancelled
}

function isProtectedUninstallTarget(targetDir: string): boolean {
  const normalizedTarget = resolve(targetDir).toLowerCase()
  const driveRoot = parse(resolve(targetDir)).root.toLowerCase()
  if (normalizedTarget === driveRoot) return true

  const protectedPaths = [
    app.getPath('home'),
    app.getPath('desktop'),
    app.getPath('documents'),
    app.getPath('downloads'),
    app.getPath('userData')
  ]
  return protectedPaths.some(path => resolve(path).toLowerCase() === normalizedTarget)
}

export async function uninstallGamePackage(
  gameId: string,
  targetDir: string,
  exeNames: string[]
): Promise<GameUninstallResult> {
  if (activeDownloader) {
    return { success: false, message: '\u5df2\u6709\u5176\u4ed6\u6e38\u620f\u7ef4\u62a4\u4efb\u52a1\u6b63\u5728\u8fdb\u884c\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5', error: 'maintenance-busy' }
  }

  const normalizedTarget = resolve(targetDir)
  if (isProtectedUninstallTarget(normalizedTarget)) {
    return { success: false, message: '\u4e3a\u907f\u514d\u8bef\u5220\u7cfb\u7edf\u6587\u4ef6\uff0c\u4e0d\u80fd\u5378\u8f7d\u8be5\u76ee\u5f55\u4e2d\u7684\u6e38\u620f', error: 'unsafe-target' }
  }

  const targetStat = await lstat(normalizedTarget).catch(() => null)
  if (!targetStat || !targetStat.isDirectory() || targetStat.isSymbolicLink()) {
    return { success: false, message: '\u6e38\u620f\u5b89\u88c5\u76ee\u5f55\u4e0d\u5b58\u5728\u6216\u4e0d\u662f\u6709\u6548\u6587\u4ef6\u5939', error: 'path-not-found' }
  }

  const gamePath = await findExe(normalizedTarget, exeNames)
  if (!gamePath) {
    return { success: false, message: '\u672a\u5728\u76ee\u6807\u76ee\u5f55\u4e2d\u627e\u5230\u53ef\u8bc6\u522b\u7684\u6e38\u620f\u4e3b\u7a0b\u5e8f\uff0c\u5df2\u505c\u6b62\u5378\u8f7d', error: 'game-executable-not-found' }
  }

  try {
    logger.info('maintenance', '\u5f00\u59cb\u5378\u8f7d: gameId=' + gameId + ', target=' + normalizedTarget)
    await rm(normalizedTarget, { recursive: true, force: true, maxRetries: UNINSTALL_MAX_RETRIES, retryDelay: UNINSTALL_RETRY_DELAY })
    return { success: true, removedPath: normalizedTarget, message: '\u6e38\u620f\u5df2\u5378\u8f7d' }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger.error('maintenance', '\u6e38\u620f\u5378\u8f7d\u5931\u8d25: ' + message)
    return { success: false, message: '\u5378\u8f7d\u5931\u8d25\uff1a' + message, error: message }
  }
}

const diskSpaceCache = new Map<string, { free: number; total: number; cachedAt: number }>()
const DISK_CACHE_TTL = 3000

export async function getDiskSpace(dirPath: string): Promise<{ free: number; total: number }> {
  try {
    const drive = dirPath.charAt(0).toUpperCase()
    const cached = diskSpaceCache.get(drive)
    if (cached && Date.now() - cached.cachedAt < DISK_CACHE_TTL) {
      return { free: cached.free, total: cached.total }
    }
    const { execSync } = await import('child_process')
    const result = execSync(`fsutil volume diskfree ${drive}:\\`, { encoding: 'utf8', timeout: 3000 })
    const freeMatch = result.match(/可用空间\s*[:：]\s*(\d+)/)
    const totalMatch = result.match(/总空间\s*[:：]\s*(\d+)/)
    const free = freeMatch ? Number(freeMatch[1]) : 0
    const total = totalMatch ? Number(totalMatch[1]) : 0
    const entry = { free, total, cachedAt: Date.now() }
    diskSpaceCache.set(drive, entry)
    return { free, total }
  } catch {
    return { free: 0, total: 0 }
  }
}

async function findExe(root: string, names: string[], depth = 0): Promise<string | null> {
  if (depth > EXE_SEARCH_MAX_DEPTH) return null
  let entries
  try { entries = await readdir(root, { withFileTypes: true }) } catch { return null }
  for (const entry of entries) {
    const path = join(root, entry.name)
    if (entry.isFile() && names.some(name => name.toLowerCase() === entry.name.toLowerCase())) return path
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === '$RECYCLE.BIN' || entry.name === 'System Volume Information') continue
    const found = await findExe(join(root, entry.name), names, depth + 1)
    if (found) return found
  }
  return null
}

export async function getDefaultMaintenanceTarget(gameId: string): Promise<string> {
  return join(app.getPath('downloads'), 'ACG Games', gameId)
}
