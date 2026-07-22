import { dialog } from 'electron'
import { existsSync, readdirSync, statSync } from 'fs'
import { dirname } from 'path'
import * as platform from './platform'
import { mainWindow } from './state'
import { settingsStore } from './settings'
import { registerRuntime, clearRuntime, runtimeStates } from './runtime'
import { writeLaunchLog } from './log'
import {
  GAME_REGISTRY,
  detectGameExeEnhanced, findGameViaRegistry, resolveRelocatedGamePath,
  persistMigratedGamePath as persistMigratedPath,
  isValidGameId, getExecutableName, shouldElevateGame,
  getLaunchConfig, detectCompanies,
  detectGameServer,
  invalidateCompaniesCache, invalidateGamePathCache
} from './game-registry'
import type { GameMaintenanceResult, GameUninstallResult } from './game-maintenance'
import { getDefaultMaintenanceTarget, installGamePackage, uninstallGamePackage, hasActiveDownload } from './game-maintenance'

export type LaunchErrorCode =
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

export interface LaunchLogEntry {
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

function wait(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

export async function checkGameRunningByIdInternal(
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
  if (configuredPath && relocatedConfiguredPath && relocatedConfiguredPath !== configuredPath) await persistMigratedPath(gameId, configuredPath, relocatedConfiguredPath)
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

export async function launchGameFromTray(gameId: string): Promise<void> {
  const settings = settingsStore.read()
  const config = getLaunchConfig(settings, gameId)
  const result = await launchGameInternal(gameId, config.exePath, config.args, config.options, 'tray')
  if (result.alreadyRunning) {
    showMainWindow()
  } else if (!result.success) {
    dialog.showErrorBox('启动失败', `${result.error || '未知错误'}${result.code ? `\n错误码：${result.code}` : ''}`)
  }
}

function showMainWindow(): void {
  if (mainWindow) {
    mainWindow.show()
    mainWindow.focus()
  }
}

export async function launchGameInternal(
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
        await persistMigratedPath(gameId, gamePath, relocated)
        gamePath = relocated
      }
    }
    if (!gamePath) {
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

    let finalArgs = launchArgs || ''
    if (extraOptions?.popupWindow && !finalArgs.includes('-popupwindow')) {
      finalArgs += ' -popupwindow'
    }
    if (extraOptions?.useD3d12 && !finalArgs.includes('-use-d3d12')) {
      finalArgs += ' -use-d3d12'
    }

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

export async function performGameMaintenance(
  gameId: string,
  action: 'update' | 'repair' | 'reinstall',
  exePath?: string,
  preferredServer?: string | null,
  providedTargetDir?: string | null
): Promise<GameMaintenanceResult> {
  if (!isValidGameId(gameId)) return { success: false, action, message: 'invalid-game-id', error: 'invalid-game-id' }
  const game = GAME_REGISTRY[gameId]
  let currentPath = typeof exePath === 'string' && exePath ? exePath : (await detectGameExeEnhanced(gameId)).exePath
  if (currentPath) {
    const relocated = await resolveRelocatedGamePath(gameId, currentPath)
    if (relocated && relocated !== currentPath) {
      await persistMigratedPath(gameId, currentPath, relocated)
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
    invalidateCompaniesCache()
    mainWindow?.webContents.send('companies-updated', await detectCompanies())
  }
  return result
}

export async function performGameUninstall(gameId: string, exePath?: string): Promise<GameUninstallResult> {
  if (!isValidGameId(gameId)) return { success: false, message: 'invalid-game-id', error: 'invalid-game-id' }
  if (hasActiveDownload()) return { success: false, message: '\u5df2\u6709\u5176\u4ed6\u6e38\u620f\u7ef4\u62a4\u4efb\u52a1\u6b63\u5728\u8fdb\u884c\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5', error: 'maintenance-busy' }

  const game = GAME_REGISTRY[gameId]
  let currentPath = typeof exePath === 'string' && exePath ? exePath : (await detectGameExeEnhanced(gameId)).exePath
  if (currentPath) {
    const relocated = await resolveRelocatedGamePath(gameId, currentPath)
    if (relocated && relocated !== currentPath) {
      await persistMigratedPath(gameId, currentPath, relocated)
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
  invalidateGamePathCache(gameId)
  mainWindow?.webContents.send('companies-updated', await detectCompanies())
  return result
}

export async function killGame(gameId: string, pid: number | null): Promise<{ success: boolean }> {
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
}


