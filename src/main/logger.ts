import { appendFile, readFile, stat, writeFile } from 'fs/promises'
import { join } from 'path'
import { app, BrowserWindow } from 'electron'

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR'

export interface LogEntry {
  timestamp: string
  level: LogLevel
  module: string
  message: string
  data?: string
}

const MAX_LOG_BYTES = 512 * 1024

class Logger {
  private logPath: string
  private writeQueue: Promise<void> = Promise.resolve()
  private buffer: LogEntry[] = []
  private subscribers: Set<(entry: LogEntry) => void> = new Set()

  constructor() {
    this.logPath = join(app.getPath('userData'), 'app.log')
  }

  private enqueue(entry: LogEntry) {
    this.buffer.push(entry)
    this.subscribers.forEach(cb => cb(entry))
    this.writeQueue = this.writeQueue.then(async () => {
      try {
        const size = await stat(this.logPath).then(s => s.size).catch(() => 0)
        if (size > MAX_LOG_BYTES) {
          const content = await readFile(this.logPath, 'utf8')
          const lines = content.split('\n')
          const keep = lines.slice(-(lines.length / 2 | 0))
          await writeFile(this.logPath, keep.join('\n') + '\n' + JSON.stringify(entry) + '\n', 'utf8')
        } else {
          await appendFile(this.logPath, JSON.stringify(entry) + '\n', 'utf8')
        }
      } catch { /* log write failure is non-fatal */ }
    })
  }

  private log(level: LogLevel, module: string, message: string, data?: unknown) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      module,
      message,
      data: data !== undefined ? (typeof data === 'string' ? data : JSON.stringify(data)) : undefined
    }
    this.enqueue(entry)
    if (level === 'INFO' || level === 'WARN' || level === 'ERROR') {
      BrowserWindow.getAllWindows().forEach(w => {
        w.webContents.send('log-entry', entry)
      })
    }
  }

  debug = (module: string, message: string, data?: unknown) => this.log('DEBUG', module, message, data)
  info = (module: string, message: string, data?: unknown) => this.log('INFO', module, message, data)
  warn = (module: string, message: string, data?: unknown) => this.log('WARN', module, message, data)
  error = (module: string, message: string, data?: unknown) => this.log('ERROR', module, message, data)

  async getRecent(limit = 500): Promise<LogEntry[]> {
    try {
      const content = await readFile(this.logPath, 'utf8')
      const lines = content.split('\n').filter(Boolean)
      return lines.slice(-limit).map(line => JSON.parse(line) as LogEntry)
    } catch {
      return []
    }
  }
}

export const logger = new Logger()
