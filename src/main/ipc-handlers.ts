import { app, ipcMain, dialog, systemPreferences, shell, clipboard, nativeImage } from 'electron'
import { join, basename, extname } from 'path'
import { execFileSync } from 'child_process'
import { pathToFileURL, fileURLToPath } from 'url'
import { accessSync, constants, statSync, existsSync } from 'fs'
import { readFile, copyFile } from 'fs/promises'
import * as platform from './platform'
import { mainWindow, setTray, tray } from './state'
import { settingsStore } from './settings'
import { type LaunchLogEntry } from './log'
import { getGameAssetsCached } from './assets'
import { getPlaytimeSessions, getPlaytimeSummary } from './runtime'
import {
  isValidGameId, GAME_REGISTRY, detectGameExeEnhanced, findGameViaRegistry,
  detectGameServer, getGameVersion, scanFolderForExe,
  resolveRelocatedGamePath, persistMigratedGamePath,
  applyLoginItemSettings, buildCompanySkeleton, getCompaniesCached,
  invalidateCompaniesCache, startCompaniesDetection
} from './game-registry'
import {
  launchGameInternal, checkGameRunningByIdInternal, killGame,
  performGameMaintenance, performGameUninstall
} from './game-launch'
import {
  checkGameUpdate, pauseDownload, resumeDownload, cancelDownload, getDiskSpace
} from './game-maintenance'
import { logger } from './logger'
import { scheduleTrayMenuRefresh } from './tray'
import type { GameUpdateCheckResult } from './game-maintenance'
import {
  getAllGameSettings, setResolutionSettings, setStarRailGraphicsModel,
  setStarRailFPS, setGenshinHDR, setVoiceLanguage, clearKeyCache
} from './game-settings-registry'

function getSystemAccentColor(): string | null {
  try {
    const color = systemPreferences.getAccentColor()
    return typeof color === 'string' && /^#[0-9a-fA-F]{8}$/.test(color) ? color : null
  } catch {
    return null
  }
}

ipcMain.handle('get-system-accent-color', () => getSystemAccentColor())

if (process.platform === 'win32') {
  systemPreferences.on('accent-color-changed', (_event, newColor) => {
    if (/^#[0-9a-fA-F]{8}$/.test(newColor)) mainWindow?.webContents.send('system-accent-color-changed', newColor)
  })
}
// --- Window Controls ---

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
  setTray(null)
  app.quit()
})

ipcMain.on('window-close-force', () => {
  tray?.destroy()
  setTray(null)
  app.quit()
})

ipcMain.on('window-set-always-on-top', (_, value: boolean) => {
  mainWindow?.setAlwaysOnTop(value)
})

// --- Game Detection & Launch ---

ipcMain.handle('get-companies', async (_, forceRefresh?: boolean) => {
  if (forceRefresh) {
    invalidateCompaniesCache()
    startCompaniesDetection()
  } else if (!getCompaniesCached()) {
    startCompaniesDetection()
  }
  return getCompaniesCached() || buildCompanySkeleton()
})

ipcMain.handle('launch-game', async (_, gameId: string, exePath: string | null, launchArgs: string = '', extraOptions?: { popupWindow?: boolean; useD3d12?: boolean }) => {
  const safePath = typeof exePath === 'string' && exePath.trim() ? exePath : null
  const safeArgs = typeof launchArgs === 'string' ? launchArgs : ''
  const safeOptions = extraOptions && typeof extraOptions === 'object'
    ? { popupWindow: extraOptions.popupWindow === true, useD3d12: extraOptions.useD3d12 === true }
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
  return await killGame(gameId, pid)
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

// --- Registry Detection ---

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

// --- Playtime ---

ipcMain.handle('get-playtime-sessions', (_, gameId?: string, limit = 100) => {
  return getPlaytimeSessions(gameId, limit)
})

ipcMain.handle('get-playtime-summary', (_, gameId?: string) => {
  return getPlaytimeSummary(gameId)
})

// --- Game Update ---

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

// --- Game Maintenance ---

ipcMain.handle('install-game', async (_, gameId: string, server?: string | null, targetDir?: string | null) =>
  performGameMaintenance(gameId, 'reinstall', undefined, typeof server === 'string' ? server : null, typeof targetDir === 'string' ? targetDir : null))
ipcMain.handle('update-game', async (_, gameId: string, exePath?: string) => performGameMaintenance(gameId, 'update', exePath))
ipcMain.handle('repair-game', async (_, gameId: string, exePath?: string) => performGameMaintenance(gameId, 'repair', exePath))
ipcMain.handle('reinstall-game', async (_, gameId: string, exePath?: string) => performGameMaintenance(gameId, 'reinstall', exePath))
ipcMain.handle('uninstall-game', async (_, gameId: string, exePath?: string) => performGameUninstall(gameId, exePath))

// --- Download Control ---

ipcMain.handle('get-disk-space', async (_, dirPath: string) => {
  if (typeof dirPath !== 'string' || dirPath.length === 0) return { free: 0, total: 0 }
  return getDiskSpace(dirPath)
})
ipcMain.handle('pause-download', async () => pauseDownload())
ipcMain.handle('resume-download', async () => resumeDownload())
ipcMain.handle('cancel-download', async () => cancelDownload())

// --- Settings / Dialogs ---

ipcMain.handle('open-media-dialog', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'Background Media', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'avif', 'mp4', 'mkv', 'webm'] }]
  })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle('get-media-url', (_, filePath: string) => {
  if (typeof filePath !== 'string' || !filePath.trim()) return null
  return pathToFileURL(filePath).toString()
})

function resolveLocalBackgroundFile(fileUrl: string): string | null {
  if (typeof fileUrl !== 'string' || !fileUrl.trim()) return null
  try {
    const parsed = new URL(fileUrl)
    if (parsed.protocol !== 'file:') return null
    const filePath = fileURLToPath(parsed)
    return existsSync(filePath) ? filePath : null
  } catch {
    return null
  }
}

function copyFileToClipboard(filePath: string): boolean {
  if (process.platform === 'win32') {
    try {
      const escapedPath = filePath.replace(/'/g, "''")
      execFileSync('powershell.exe', [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `$ErrorActionPreference = 'Stop'; Set-Clipboard -LiteralPath '${escapedPath}'`
      ], { stdio: 'ignore', windowsHide: true })
      return true
    } catch {
      // Fall through to the Electron clipboard fallback.
    }
  }

  try {
    const image = nativeImage.createFromPath(filePath)
    if (!image.isEmpty()) {
      clipboard.writeImage(image)
      return true
    }
  } catch {
    // Fall through to copying the source path.
  }
  clipboard.writeText(filePath)
  return true
}

ipcMain.handle('copy-background-file', (_, fileUrl: string) => {
  const filePath = resolveLocalBackgroundFile(fileUrl)
  if (!filePath) return false
  try {
    return copyFileToClipboard(filePath)
  } catch {
    return false
  }
})

ipcMain.handle('save-background-file', async (_, fileUrl: string) => {
  const filePath = resolveLocalBackgroundFile(fileUrl)
  if (!filePath) return false
  const result = await dialog.showSaveDialog({
    defaultPath: basename(filePath),
    filters: [{ name: 'Background Media', extensions: [extname(filePath).replace('.', '')] }]
  })
  if (result.canceled || !result.filePath) return false
  try {
    if (result.filePath.toLowerCase() !== filePath.toLowerCase()) {
      await copyFile(filePath, result.filePath)
    }
    return true
  } catch {
    return false
  }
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

ipcMain.handle('scan-folder-for-exe', async (_, gameId: string, folderPath: string) => {
  if (!isValidGameId(gameId) || typeof folderPath !== 'string' || folderPath.length === 0) return null
  return await scanFolderForExe(gameId, folderPath)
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

ipcMain.handle('load-settings', () => JSON.stringify(settingsStore.loadNormalized()))

ipcMain.handle('open-logs-folder', () => {
  shell.openPath(app.getPath('userData'))
})

ipcMain.handle('open-external', (_, url: string) => {
  if (typeof url !== 'string' || url.length === 0) return
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      shell.openExternal(url)
    }
  } catch { /* ignore invalid URLs */ }
})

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
      } catch { /* ignore malformed lines */ }
    }
    return entries.reverse()
  } catch {
    return []
  }
})

// --- Game Settings (Registry: Resolution, FPS, HDR, etc.) ---

ipcMain.handle('get-game-settings', async (_, gameId: string) => {
  if (typeof gameId !== 'string') return null
  return await getAllGameSettings(gameId)
})

ipcMain.handle('set-game-setting', async (_, gameId: string, key: string, value: unknown) => {
  if (typeof gameId !== 'string' || typeof key !== 'string') return false
  try {
    switch (key) {
      case 'resolution': {
        const v = value as { width: number; height: number; isFullScreen: boolean }
        return await setResolutionSettings(gameId, v.width, v.height, v.isFullScreen)
      }
      case 'starRailGraphics': {
        return await setStarRailGraphicsModel(gameId, value as Record<string, unknown>)
      }
      case 'fps': {
        return await setStarRailFPS(gameId, value as number)
      }
      case 'hdr': {
        const v = value as { enabled: boolean; maxLuminance: number; scenePaperWhite: number; uiPaperWhite: number }
        return await setGenshinHDR(gameId, v.enabled, v.maxLuminance, v.scenePaperWhite, v.uiPaperWhite)
      }
      case 'voiceLanguage': {
        return await setVoiceLanguage(gameId, value as number)
      }
      default:
        return false
    }
  } catch {
    return false
  }
})

ipcMain.handle('clear-settings-registry-cache', async () => {
  clearKeyCache()
})

// --- Game Assets ---

ipcMain.handle('get-game-assets', (_, gameId: string) => {
  if (!isValidGameId(gameId)) return null
  const companyId = GAME_REGISTRY[gameId]?.company?.toLowerCase()
  return getGameAssetsCached(gameId, companyId)
})

ipcMain.handle('get-app-logs', async (_, limit?: number) => {
  return await logger.getRecent(limit ?? 500)
})

// --- Background Management ---

import {
  listBackgroundFiles, deleteBackgroundFile, openAndImportBgFile,
  getBackgroundFileUrl
} from './background-service'

ipcMain.handle('get-custom-backgrounds', () => {
  return listBackgroundFiles()
})

ipcMain.handle('import-custom-background', async () => {
  return await openAndImportBgFile()
})

ipcMain.handle('delete-custom-background', (_, filename: string) => {
  if (typeof filename !== 'string') return false
  return deleteBackgroundFile(filename)
})

ipcMain.handle('get-background-file-url', (_, filename: string) => {
  if (typeof filename !== 'string') return null
  return getBackgroundFileUrl(filename)
})
