import { writeFile, rename } from 'fs/promises'
import { readFileSync } from 'fs'
import { join } from 'path'
import { app } from 'electron'
import * as platform from './platform'
import { mainWindow } from './state'
import { RUNTIME_MONITOR_INTERVAL } from '../shared/constants'

export interface GameRuntimeState {
  pid: number
  startedAt: number
  exePath: string
  source: 'window' | 'tray' | 'detected'
}

export interface PlaytimeSession {
  id: string
  gameId: string
  exePath: string
  startedAt: number
  endedAt: number | null
  durationMs: number
}

interface PlaytimeStoreData { sessions: PlaytimeSession[] }

export const runtimeStates = new Map<string, GameRuntimeState>()
let runtimeMonitorTimer: ReturnType<typeof setInterval> | null = null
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

export function registerRuntime(gameId: string, state: GameRuntimeState): void {
  runtimeStates.set(gameId, state)
  startPlaytimeSession(gameId, state)
}

export function clearRuntime(gameId: string, pid?: number): void {
  const current = runtimeStates.get(gameId)
  if (!current || pid === undefined || current.pid === pid) {
    runtimeStates.delete(gameId)
    finishPlaytimeSession(gameId)
  }
}

export function startRuntimeMonitor(): void {
  if (runtimeMonitorTimer) return
  runtimeMonitorTimer = setInterval(() => {
    for (const [gameId, state] of runtimeStates) {
      if (!platform.checkProcessRunningByPid(state.pid)) {
        runtimeStates.delete(gameId)
        finishPlaytimeSession(gameId)
        mainWindow?.webContents.send('game-runtime-stopped', gameId)
      }
    }
  }, RUNTIME_MONITOR_INTERVAL)
}

export function stopRuntimeMonitor(): void {
  if (runtimeMonitorTimer) {
    clearInterval(runtimeMonitorTimer)
    runtimeMonitorTimer = null
  }
  for (const gameId of runtimeStates.keys()) finishPlaytimeSession(gameId)
  runtimeStates.clear()
}

export function getPlaytimeSessions(gameId?: string, limit = 100): PlaytimeSession[] {
  const nowValue = Date.now()
  const requestedLimit = Number.isFinite(limit) ? Math.floor(limit) : 100
  const sessions = readPlaytimeData().sessions.map(session => {
    if (session.endedAt !== null) return { ...session }
    return { ...session, endedAt: nowValue, durationMs: Math.max(0, nowValue - session.startedAt) }
  })
    .filter(session => !gameId || session.gameId === gameId)
    .sort((a, b) => b.startedAt - a.startedAt)
  return requestedLimit <= 0 ? sessions : sessions.slice(0, Math.min(5000, requestedLimit))
}

export function getPlaytimeSummary(gameId?: string) {
  const nowDate = new Date()
  const todayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime()
  const weekStartDate = new Date(todayStart)
  const day = weekStartDate.getDay() || 7
  weekStartDate.setDate(weekStartDate.getDate() - day + 1)
  const weekStart = weekStartDate.getTime()
  const nowValue = Date.now()
  const sessions = readPlaytimeData().sessions
    .filter(session => !gameId || session.gameId === gameId)
    .map(session => {
      const endedAt = session.endedAt ?? nowValue
      const durationMs = session.endedAt === null
        ? Math.max(0, endedAt - session.startedAt)
        : Math.max(0, session.durationMs)
      return { ...session, endedAt, durationMs }
    })
  const totalMs = sessions.reduce((sum, session) => sum + session.durationMs, 0)
  const todayMs = sessions.reduce((sum, session) => sum + Math.max(0, session.endedAt - Math.max(session.startedAt, todayStart)), 0)
  const weekMs = sessions.reduce((sum, session) => sum + Math.max(0, session.endedAt - Math.max(session.startedAt, weekStart)), 0)
  return { totalMs, todayMs, weekMs, lastPlayedAt: sessions.reduce((latest, session) => Math.max(latest, session.startedAt), 0) || null }
}
