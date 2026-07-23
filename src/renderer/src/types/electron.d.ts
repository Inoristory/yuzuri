import type { Company, GameAssets } from './game'
import type { BackgroundFileItem } from './background'

export interface LogEntry {
  timestamp: string
  level: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR'
  module: string
  message: string
  data?: string
}

export interface DownloadProgress {
  phase: 'download' | 'verify' | 'extract' | 'done'
  totalBytes: number
  downloadedBytes: number
  speed: number
  filesCompleted: number
  totalFiles: number
}

declare global {
  interface ElectronAPI {
    minimize: () => void
    maximize: () => void
    close: () => void
    closeForce: () => void
    setAlwaysOnTop: (value: boolean) => void
    getSystemAccentColor: () => Promise<string | null>
    onSystemAccentColorChanged: (callback: (color: string) => void) => () => void
    getCompanies: (forceRefresh?: boolean) => Promise<Company[]>
    onCompaniesUpdated: (callback: (companies: Company[]) => void) => () => void
    launchGame: (gameId: string, exePath?: string, args?: string, extraOptions?: { popupWindow?: boolean; useD3d12?: boolean }) => Promise<{ success: boolean; error?: string; code?: string; pid?: number; startedAt?: number; alreadyRunning?: boolean }>
    getGamePath: (gameId: string) => Promise<string | null>
    validateGamePath: (exePath: string) => Promise<boolean>
    detectGameViaRegistry: (gameId: string) => Promise<string | null>
    detectGameServer: (gameId: string, exePath: string) => Promise<string | null>
    getGameVersion: (exePath: string) => Promise<string | null>
    checkGameUpdate: (gameId: string, exePath?: string) => Promise<{ supported: boolean; checkedAt: string; localVersion: string | null; remoteVersion: string | null; updateAvailable: boolean; downloadUrl?: string; downloadSize?: number; error?: string }>
    installGame: (gameId: string, server?: string | null, targetDir?: string | null) => Promise<{ success: boolean; action: 'update' | 'repair' | 'reinstall'; gamePath?: string; version?: string | null; message: string; error?: string }>
    updateGame: (gameId: string, exePath?: string) => Promise<{ success: boolean; action: 'update' | 'repair' | 'reinstall'; gamePath?: string; version?: string | null; message: string; error?: string }>
    repairGame: (gameId: string, exePath?: string) => Promise<{ success: boolean; action: 'update' | 'repair' | 'reinstall'; gamePath?: string; version?: string | null; message: string; error?: string }>
    reinstallGame: (gameId: string, exePath?: string) => Promise<{ success: boolean; action: 'update' | 'repair' | 'reinstall'; gamePath?: string; version?: string | null; message: string; error?: string }>
    uninstallGame: (gameId: string, exePath?: string) => Promise<{ success: boolean; removedPath?: string; message: string; error?: string }>
    onGameMaintenanceProgress: (callback: (payload: { gameId: string; action: 'update' | 'repair' | 'reinstall'; progress: DownloadProgress }) => void) => () => void
    getPlaytimeSummary: (gameId?: string) => Promise<{ totalMs: number; todayMs: number; weekMs: number; lastPlayedAt: number | null }>
    getPlaytimeSessions: (gameId?: string, limit?: number) => Promise<Array<{ id: string; gameId: string; exePath: string; startedAt: number; endedAt: number | null; durationMs: number }>>
    onGamePathMigrated: (callback: (payload: { gameId: string; oldPath: string; newPath: string }) => void) => () => void
    openFileDialog: () => Promise<string | null>
    openMediaDialog: () => Promise<string | null>
    getMediaUrl: (filePath: string) => Promise<string | null>
    copyBackgroundFile: (fileUrl: string) => Promise<boolean>
    saveBackgroundFile: (fileUrl: string) => Promise<boolean>
    openFolderDialog: () => Promise<string | null>
    scanFolderForExe: (gameId: string, folderPath: string) => Promise<string | null>
    saveSettings: (settings: string) => Promise<boolean>
    loadSettings: () => Promise<string | null>
    getLaunchLogs: (limit?: number) => Promise<Array<{
      time: string
      gameId: string
      exePath: string
      args: string
      pid?: number
      success: boolean
      error?: string
      code?: string
      source?: 'window' | 'tray'
    }>>
    checkGameRunning: (exePath: string) => Promise<{ running: boolean; pid?: number }>
    checkGameRunningByPid: (pid: number) => Promise<{ running: boolean }>
    checkGameRunningById: (gameId: string, exePath?: string) => Promise<{ running: boolean; pid?: number; startedAt?: number }>
    onGameRuntimeStopped: (callback: (gameId: string) => void) => () => void
    killGame: (gameId: string, pid: number | null) => Promise<{ success: boolean }>
    getGameAssets: (gameId: string) => Promise<GameAssets | null>
    getCustomBackgrounds: () => Promise<BackgroundFileItem[]>
    importCustomBackground: () => Promise<{ fileName: string; filePath: string } | null>
    deleteCustomBackground: (filename: string) => Promise<boolean>
    getBackgroundFileUrl: (filename: string) => Promise<string | null>
    getAppLogs: (limit?: number) => Promise<LogEntry[]>
    onLogEntry: (callback: (entry: LogEntry) => void) => () => void
    getGameSettings: (gameId: string) => Promise<Record<string, unknown> | null>
    setGameSetting: (gameId: string, key: string, value: unknown) => Promise<boolean>
    clearSettingsRegistryCache: () => Promise<void>
    getDiskSpace: (dirPath: string) => Promise<{ free: number; total: number }>
    pauseDownload: () => Promise<boolean>
    resumeDownload: () => Promise<boolean>
    cancelDownload: () => Promise<boolean>
    openExternal: (url: string) => void
    openLogsFolder: () => void
  }

  interface Window {
    api: ElectronAPI
  }
}
