import { execFile } from 'child_process'
import { existsSync } from 'fs'
import { dirname } from 'path'

/**
 * Platform abstraction layer for OS-specific operations.
 * Currently supports Windows; structure designed for cross-platform extension.
 */

// ─── Drive Detection ────────────────────────────────────────────────────────

/**
 * Get all available drive roots on the current platform.
 * On Windows: detects all available drive letters from C: onwards.
 */
export function getAvailableDrives(): string[] {
  const drives: string[] = []
  // Try all letters from C to Z
  for (let i = 2; i <= 25; i++) {
    const letter = String.fromCharCode(65 + i) // C=67 → C, D=68, ...
    const root = `${letter}:\\`
    try {
      if (existsSync(root)) drives.push(root)
    } catch { /* skip inaccessible drives */ }
  }
  return drives
}

// ─── Game Launching ─────────────────────────────────────────────────────────



export interface GameLaunchResult {
  success: boolean
  error?: string
  code?: 'spawn-error' | 'permission-denied'
  pid?: number
}

export function launchGameViaPowerShell(exePath: string, args: string = '', elevated = false): Promise<GameLaunchResult> {
  if (process.platform !== 'win32') {
    return Promise.resolve({
      success: false,
      error: '\u5f53\u524d\u5e73\u53f0\u4e0d\u652f\u6301\u517c\u5bb9\u542f\u52a8\u65b9\u5f0f',
      code: 'spawn-error'
    })
  }

  const gameDir = dirname(exePath)
  const script = [
    '$startInfo = New-Object System.Diagnostics.ProcessStartInfo',
    '$startInfo.FileName = $env:GAME_EXE_PATH',
    '$startInfo.WorkingDirectory = $env:GAME_WORKING_DIRECTORY',
    '$startInfo.UseShellExecute = $true',
    args ? '$startInfo.Arguments = $env:GAME_ARGUMENTS' : '',
    elevated ? '$startInfo.Verb = "runas"' : '',
    '$process = [System.Diagnostics.Process]::Start($startInfo)',
    '$process.Id'
  ].filter(Boolean).join('; ')

  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      {
        windowsHide: true,
        timeout: 10000,
        env: {
          ...process.env,
          GAME_EXE_PATH: exePath,
          GAME_WORKING_DIRECTORY: gameDir,
          GAME_ARGUMENTS: args
        }
      },
      (error, stdout, stderr) => {
        if (error) {
          const errorCode = String(error.code ?? '')
          const permissionDenied = errorCode === 'EACCES' || errorCode === 'EPERM' || (elevated && /cancel|canceled|1223/i.test(stderr || error.message))
          resolve({
            success: false,
            error: permissionDenied
              ? '\u6ca1\u6709\u6743\u9650\u542f\u52a8\u8be5\u6e38\u620f\uff0c\u8bf7\u68c0\u67e5\u6587\u4ef6\u6743\u9650\u6216\u5b89\u5168\u8f6f\u4ef6\u62e6\u622a'
              : '\u542f\u52a8\u5931\u8d25: ' + (stderr.trim() || error.message),
            code: permissionDenied ? 'permission-denied' : 'spawn-error'
          })
          return
        }
        const pidLines = stdout.trim().split(/\r?\n/).map(line => line.trim()).filter(Boolean)
        const pid = Number.parseInt(pidLines[pidLines.length - 1] || '', 10)
        resolve({ success: true, pid: Number.isInteger(pid) && pid > 0 ? pid : undefined })
      }
    )
  })
}

/**
 * Launch using Windows ShellExecute semantics. This mirrors Starward's normal
 * launcher path without forcing administrator elevation for arbitrary paths.
 */
export function launchGame(exePath: string, args: string = '', elevated = false): Promise<GameLaunchResult> {
  return launchGameViaPowerShell(exePath, args, elevated)
}

// ─── Process Monitoring ─────────────────────────────────────────────────────

const processCheckCache = new Map<string, { timestamp: number; result: { running: boolean; pid?: number } }>()
const processCheckRequests = new Map<string, Promise<{ running: boolean; pid?: number }>>()
const PROCESS_CHECK_CACHE_TTL = 300

function getCachedProcessResult(key: string): { running: boolean; pid?: number } | null {
  const cached = processCheckCache.get(key)
  if (cached && performance.now() - cached.timestamp < PROCESS_CHECK_CACHE_TTL) {
    return cached.result
  }
  return null
}

function setProcessCache(key: string, result: { running: boolean; pid?: number }): void {
  processCheckCache.set(key, { timestamp: performance.now(), result })
}

export function checkProcessRunning(exeName: string): Promise<{ running: boolean; pid?: number }> {
  const normalizedName = exeName.trim().split(/[\\/]/).pop() || ''
  if (!normalizedName) return Promise.resolve({ running: false })
  const key = 'name:' + normalizedName.toLowerCase()
  const cached = getCachedProcessResult(key)
  if (cached) return Promise.resolve(cached)
  const existing = processCheckRequests.get(key)
  if (existing) return existing

  const request = new Promise<{ running: boolean; pid?: number }>((resolve) => {
    execFile(
      'tasklist.exe',
      ['/FI', 'IMAGENAME eq ' + normalizedName, '/FO', 'CSV', '/NH'],
      { windowsHide: true, timeout: 5000 },
      (err, stdout) => {
        let result: { running: boolean; pid?: number } = { running: false }
        if (!err || stdout) {
          const line = stdout.trim().split(/\r?\n/).find(value => value.trim())
          const parts = line?.split(',') || []
          const pid = Number.parseInt(parts[1]?.replace(/"/g, '') || '', 10)
          if (Number.isInteger(pid) && pid > 0) result = { running: true, pid }
        }
        setProcessCache(key, result)
        resolve(result)
      }
    )
  }).finally(() => {
    if (processCheckRequests.get(key) === request) processCheckRequests.delete(key)
  })
  processCheckRequests.set(key, request)
  return request
}

/**
 * Check a process by its complete executable path.
 * Win32_Process is used instead of tasklist because tasklist only exposes the
 * image name and can therefore match an unrelated executable with the same name.
 */
export function checkProcessRunningByPath(exePath: string): Promise<{ running: boolean; pid?: number }> {
  const normalizedPath = exePath.trim()
  if (!normalizedPath) return Promise.resolve({ running: false })
  const key = 'path:' + normalizedPath.toLowerCase()
  const cached = getCachedProcessResult(key)
  if (cached) return Promise.resolve(cached)
  const existing = processCheckRequests.get(key)
  if (existing) return existing

  if (process.platform !== 'win32') {
    return checkProcessRunning(normalizedPath.split(/[\\/]/).pop() || normalizedPath)
  }

  const request = new Promise<{ running: boolean; pid?: number }>((resolve) => {
    const cacheAndResolve = (result: { running: boolean; pid?: number }) => {
      setProcessCache(key, result)
      resolve(result)
    }
    const script = `
$target = [System.IO.Path]::GetFullPath($env:GAME_EXE_PATH)
$targetName = [System.IO.Path]::GetFileName($target)
Get-CimInstance Win32_Process -Filter "Name = '$($targetName.Replace("'", "''"))'" |
  Where-Object { $_.ExecutablePath -and ([System.IO.Path]::GetFullPath($_.ExecutablePath) -ieq $target) } |
  Select-Object -First 1 ProcessId |
  ConvertTo-Json -Compress
`.trim()

    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { windowsHide: true, timeout: 5000, env: { ...process.env, GAME_EXE_PATH: normalizedPath } },
      (err, stdout) => {
        if (err) {
          const exeName = normalizedPath.split(/[\\/]/).pop() || normalizedPath
          void checkProcessRunning(exeName).then(cacheAndResolve)
          return
        }
        if (!stdout.trim()) return cacheAndResolve({ running: false })
        try {
          const parsed = JSON.parse(stdout.trim()) as { ProcessId?: number }
          const pid = Number(parsed?.ProcessId)
          cacheAndResolve(Number.isInteger(pid) && pid > 0 ? { running: true, pid } : { running: false })
        } catch {
          cacheAndResolve({ running: false })
        }
      }
    )
  }).finally(() => {
    if (processCheckRequests.get(key) === request) processCheckRequests.delete(key)
  })
  processCheckRequests.set(key, request)
  return request
}

/**
 * Lightweight process existence check using zero-signal kill.
 * Does NOT terminate the process — `process.kill(pid, 0)` only checks
 * if the process exists. Much faster than spawning `tasklist`.
 */
export function checkProcessRunningByPid(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (err: unknown) {
    // ESRCH: process definitely doesn't exist
    // EPERM/EACCES: process exists but we lack permission to signal it
    if (err && typeof err === 'object' && 'code' in err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code === 'ESRCH') return false
    }
    // For EPERM, EACCES, or any other error, assume process exists
    return true
  }
}

/**
 * Kill a game process by PID or by executable name.
 * Returns true if the process was successfully terminated.
 */
function runTaskkill(args: string[], elevated = false): Promise<boolean> {
  if (!elevated) {
    return new Promise((resolve) => {
      execFile('taskkill.exe', args, { windowsHide: true, timeout: 10000 }, (err) => {
        resolve(!err)
      })
    })
  }

  return new Promise((resolve) => {
    const script = `
try {
  $taskkillArgs = [string[]](ConvertFrom-Json -InputObject $env:TASKKILL_ARGUMENTS)
  $taskkillPath = Join-Path $env:SystemRoot 'System32\\taskkill.exe'
  $process = Start-Process -FilePath $taskkillPath -ArgumentList $taskkillArgs -Verb RunAs -Wait -PassThru -WindowStyle Hidden
  exit $process.ExitCode
} catch {
  exit 1
}
`.trim()

    execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
      {
        windowsHide: true,
        timeout: 30000,
        env: { ...process.env, TASKKILL_ARGUMENTS: JSON.stringify(args) }
      },
      (err) => resolve(!err)
    )
  })
}

async function tryTaskkill(args: string[]): Promise<boolean> {
  if (await runTaskkill(args)) return true
  return await runTaskkill(args, true)
}

export function killProcess(pid: number | null, exeName?: string): Promise<boolean> {
  return (async () => {
    if (pid !== null && await tryTaskkill(['/f', '/t', '/pid', String(pid)])) {
      return true
    }
    if (exeName) {
      return await tryTaskkill(['/f', '/im', exeName])
    }
    return false
  })()
}
