import { contextBridge, ipcRenderer } from 'electron'
import type { Company, GameAssets } from '../renderer/src/types/game'
import type { LogEntry } from '../main/logger'

const api = {
  // Window controls
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  closeForce: () => ipcRenderer.send('window-close-force'),
  setAlwaysOnTop: (value: boolean) => ipcRenderer.send('window-set-always-on-top', value),
  getSystemAccentColor: (): Promise<string | null> => ipcRenderer.invoke('get-system-accent-color'),
  onSystemAccentColorChanged: (callback: (color: string) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, color: string) => callback(color)
    ipcRenderer.on('system-accent-color-changed', listener)
    return () => ipcRenderer.removeListener('system-accent-color-changed', listener)
  },

  // Game operations
  getCompanies: (forceRefresh?: boolean): Promise<Company[]> => ipcRenderer.invoke('get-companies', forceRefresh),
  onCompaniesUpdated: (callback: (companies: Company[]) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, companies: Company[]) => callback(companies)
    ipcRenderer.on('companies-updated', listener)
    return () => ipcRenderer.removeListener('companies-updated', listener)
  },
  launchGame: (gameId: string, exePath?: string, args?: string, extraOptions?: { popupWindow?: boolean; useD3d12?: boolean }): Promise<{ success: boolean; error?: string; code?: string; pid?: number; startedAt?: number; alreadyRunning?: boolean }> => {
    return ipcRenderer.invoke('launch-game', gameId, exePath || null, args || '', extraOptions || {})
  },
  getGamePath: (gameId: string): Promise<string | null> => ipcRenderer.invoke('get-game-path', gameId),
  validateGamePath: (exePath: string): Promise<boolean> => ipcRenderer.invoke('validate-game-path', exePath),

  // Process monitoring
  checkGameRunning: (exePath: string): Promise<{ running: boolean; pid?: number }> =>
    ipcRenderer.invoke('check-game-running', exePath),
  checkGameRunningByPid: (pid: number): Promise<{ running: boolean }> =>
    ipcRenderer.invoke('check-game-running-by-pid', pid),
  checkGameRunningById: (gameId: string, exePath?: string): Promise<{ running: boolean; pid?: number; startedAt?: number }> =>
    ipcRenderer.invoke('check-game-running-by-id', gameId, exePath || null),
  onGameRuntimeStopped: (callback: (gameId: string) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, gameId: string) => callback(gameId)
    ipcRenderer.on('game-runtime-stopped', listener)
    return () => ipcRenderer.removeListener('game-runtime-stopped', listener)
  },
  killGame: (gameId: string, pid: number | null): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('kill-game', gameId, pid),

  // Game detection
  detectGameViaRegistry: (gameId: string): Promise<string | null> =>
    ipcRenderer.invoke('detect-game-via-registry', gameId),
  detectGameServer: (gameId: string, exePath: string): Promise<string | null> =>
    ipcRenderer.invoke('detect-game-server', gameId, exePath),
  getGameVersion: (exePath: string): Promise<string | null> =>
    ipcRenderer.invoke('get-game-version', exePath),
  checkGameUpdate: (gameId: string, exePath?: string): Promise<{
    supported: boolean
    checkedAt: string
    localVersion: string | null
    remoteVersion: string | null
    updateAvailable: boolean
    downloadUrl?: string
    downloadSize?: number
    error?: string
  }> => ipcRenderer.invoke('check-game-update', gameId, exePath || null),
  installGame: (gameId: string, server?: string | null, targetDir?: string | null): Promise<{ success: boolean; action: 'update' | 'repair' | 'reinstall'; gamePath?: string; version?: string | null; message: string; error?: string }> =>
    ipcRenderer.invoke('install-game', gameId, server || null, targetDir || null),
  updateGame: (gameId: string, exePath?: string): Promise<{ success: boolean; action: 'update' | 'repair' | 'reinstall'; gamePath?: string; version?: string | null; message: string; error?: string }> =>
    ipcRenderer.invoke('update-game', gameId, exePath || null),
  repairGame: (gameId: string, exePath?: string): Promise<{ success: boolean; action: 'update' | 'repair' | 'reinstall'; gamePath?: string; version?: string | null; message: string; error?: string }> =>
    ipcRenderer.invoke('repair-game', gameId, exePath || null),
  reinstallGame: (gameId: string, exePath?: string): Promise<{ success: boolean; action: 'update' | 'repair' | 'reinstall'; gamePath?: string; version?: string | null; message: string; error?: string }> =>
    ipcRenderer.invoke('reinstall-game', gameId, exePath || null),
  uninstallGame: (gameId: string, exePath?: string): Promise<{ success: boolean; removedPath?: string; message: string; error?: string }> =>
    ipcRenderer.invoke('uninstall-game', gameId, exePath || null),
  onGameMaintenanceProgress: (callback: (payload: { gameId: string; action: 'update' | 'repair' | 'reinstall'; progress: { phase: 'download' | 'done'; totalBytes: number; downloadedBytes: number; speed: number; filesCompleted: number; totalFiles: number } }) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: { gameId: string; action: 'update' | 'repair' | 'reinstall'; progress: { phase: 'download' | 'done'; totalBytes: number; downloadedBytes: number; speed: number; filesCompleted: number; totalFiles: number } }) => callback(payload)
    ipcRenderer.on('game-maintenance-progress', listener)
    return () => ipcRenderer.removeListener('game-maintenance-progress', listener)
  },
  getPlaytimeSummary: (gameId?: string): Promise<{ totalMs: number; todayMs: number; weekMs: number; lastPlayedAt: number | null }> =>
    ipcRenderer.invoke('get-playtime-summary', gameId || null),
  getPlaytimeSessions: (gameId?: string, limit?: number): Promise<Array<{ id: string; gameId: string; exePath: string; startedAt: number; endedAt: number | null; durationMs: number }>> =>
    ipcRenderer.invoke('get-playtime-sessions', gameId || null, limit ?? 100),
  onGamePathMigrated: (callback: (payload: { gameId: string; oldPath: string; newPath: string }) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: { gameId: string; oldPath: string; newPath: string }) => callback(payload)
    ipcRenderer.on('game-path-migrated', listener)
    return () => ipcRenderer.removeListener('game-path-migrated', listener)
  },

  // Download control
  getDiskSpace: (dirPath: string): Promise<{ free: number; total: number }> => ipcRenderer.invoke('get-disk-space', dirPath),
  pauseDownload: (): Promise<boolean> => ipcRenderer.invoke('pause-download'),
  resumeDownload: (): Promise<boolean> => ipcRenderer.invoke('resume-download'),
  cancelDownload: (): Promise<boolean> => ipcRenderer.invoke('cancel-download'),

  // Settings
  openFileDialog: (): Promise<string | null> => ipcRenderer.invoke('open-file-dialog'),
  openMediaDialog: (): Promise<string | null> => ipcRenderer.invoke('open-media-dialog'),
  getMediaUrl: (filePath: string): Promise<string | null> => ipcRenderer.invoke('get-media-url', filePath),
  copyBackgroundFile: (fileUrl: string): Promise<boolean> => ipcRenderer.invoke('copy-background-file', fileUrl),
  saveBackgroundFile: (fileUrl: string): Promise<boolean> => ipcRenderer.invoke('save-background-file', fileUrl),
  openFolderDialog: (): Promise<string | null> => ipcRenderer.invoke('open-folder-dialog'),
  scanFolderForExe: (gameId: string, folderPath: string): Promise<string | null> => ipcRenderer.invoke('scan-folder-for-exe', gameId, folderPath),
  saveSettings: (settings: string): Promise<boolean> => ipcRenderer.invoke('save-settings', settings),
  loadSettings: (): Promise<string | null> => ipcRenderer.invoke('load-settings'),
  getLaunchLogs: (limit?: number): Promise<Array<{
    time: string
    gameId: string
    exePath: string
    args: string
    success: boolean
    error?: string
    code?: string
    source?: 'window' | 'tray'
  }>> => ipcRenderer.invoke('get-launch-logs', limit),

  // Game assets
  getGameAssets: (gameId: string): Promise<GameAssets | null> =>
    ipcRenderer.invoke('get-game-assets', gameId),

  // Utilities
  openExternal: (url: string) => ipcRenderer.invoke('open-external', url),
  openLogsFolder: () => ipcRenderer.invoke('open-logs-folder'),

  // Game Settings
  getGameSettings: (gameId: string): Promise<Record<string, unknown> | null> =>
    ipcRenderer.invoke('get-game-settings', gameId),
  setGameSetting: (gameId: string, key: string, value: unknown): Promise<boolean> =>
    ipcRenderer.invoke('set-game-setting', gameId, key, value),
  clearSettingsRegistryCache: (): Promise<void> =>
    ipcRenderer.invoke('clear-settings-registry-cache'),

  // Background management
  getCustomBackgrounds: (): Promise<Array<{ filePath: string; fileName: string; fileSize: number; isVideo: boolean; creationTime: string }>> =>
    ipcRenderer.invoke('get-custom-backgrounds'),
  importCustomBackground: (): Promise<{ fileName: string; filePath: string } | null> =>
    ipcRenderer.invoke('import-custom-background'),
  deleteCustomBackground: (filename: string): Promise<boolean> =>
    ipcRenderer.invoke('delete-custom-background', filename),
  getBackgroundFileUrl: (filename: string): Promise<string | null> =>
    ipcRenderer.invoke('get-background-file-url', filename),

  // Logger
  getAppLogs: (limit?: number): Promise<LogEntry[]> => ipcRenderer.invoke('get-app-logs', limit ?? 500),
  onLogEntry: (callback: (entry: LogEntry) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, entry: LogEntry) => callback(entry)
    ipcRenderer.on('log-entry', listener)
    return () => ipcRenderer.removeListener('log-entry', listener)
  },
}

contextBridge.exposeInMainWorld('api', api)

export type ElectronAPI = typeof api




