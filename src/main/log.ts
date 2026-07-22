import { appendFile, writeFile, stat, open } from 'fs/promises'
import { join } from 'path'
import { app } from 'electron'

export const MAX_LAUNCH_LOG_BYTES = 512 * 1024
export const MAX_DIAGNOSTIC_LOG_BYTES = 512 * 1024

let launchLogWriteQueue = Promise.resolve()
let diagnosticLogWriteQueue = Promise.resolve()

export interface LaunchLogEntry {
  time: string
  gameId: string
  exePath: string
  args: string
  pid?: number
  success: boolean
  error?: string
  code?: string
  source?: 'window' | 'tray'
}

async function trimLogIfNeeded(logPath: string, maxBytes: number): Promise<void> {
  const { size } = await stat(logPath)
  if (size <= maxBytes) return

  const fd = await open(logPath, 'r')
  try {
    const readLen = Math.min(maxBytes, size)
    const startPos = size - readLen
    const buffer = Buffer.alloc(readLen)
    await fd.read(buffer, 0, readLen, startPos)
    const content = buffer.toString('utf-8')
    const firstLineBreak = content.indexOf('\n')
    await writeFile(logPath, firstLineBreak >= 0 ? content.slice(firstLineBreak + 1) : content, 'utf-8')
  } finally {
    await fd.close()
  }
}

export async function writeLaunchLog(entry: Omit<LaunchLogEntry, 'time'>): Promise<void> {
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

export async function writeDiagnosticLog(category: string, details: unknown): Promise<void> {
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
