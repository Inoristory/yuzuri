<template>
  <div>
    <section class="history-section">
      <div class="section-title">游戏时长</div>
      <div class="playtime-cards">
        <div class="playtime-card"><span>今日</span><strong>{{ formatDuration(totalPlaytime.todayMs) }}</strong></div>
        <div class="playtime-card"><span>本周</span><strong>{{ formatDuration(totalPlaytime.weekMs) }}</strong></div>
        <div class="playtime-card"><span>累计</span><strong>{{ formatDuration(totalPlaytime.totalMs) }}</strong></div>
      </div>
    </section>

    <details class="launch-log-section" :open="logsOpen" @toggle="logsOpen = ($event.target as HTMLDetailsElement).open">
      <summary>
        <span>最近启动记录</span>
        <button class="log-refresh-btn" title="刷新启动记录" @click.prevent="loadLaunchLogs">↻</button>
      </summary>
      <div v-if="isLoadingLogs" class="log-empty">正在读取启动记录...</div>
      <div v-else-if="launchLogs.length === 0" class="log-empty">暂无启动记录</div>
      <div v-else class="log-list">
        <div v-for="(log, index) in launchLogs" :key="`${log.time}-${log.gameId}-${log.exePath}`" class="log-entry" :class="{ failed: !log.success }">
          <div class="log-status" :class="{ success: log.success }">{{ log.success ? '\u6210\u529f' : '\u5931\u8d25' }}</div>
          <div class="log-main">
            <div class="log-title"><span>{{ gameName(log.gameId) }}</span><span class="log-source">{{ log.source === 'tray' ? '\u6258\u76d8' : '\u7a97\u53e3' }}</span></div>
            <div class="log-meta">{{ formatLogTime(log.time) }}<span v-if="log.code"> ? {{ log.code }}</span></div>
            <div v-if="log.error" class="log-error">{{ log.error }}</div>
          </div>
        </div>
      </div>
    </details>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useGameStore } from '../stores/game'

const store = useGameStore()

const launchLogs = ref<Awaited<ReturnType<typeof window.api.getLaunchLogs>>>([])
const isLoadingLogs = ref(false)
const logsOpen = ref(true)
const totalPlaytime = reactive({ totalMs: 0, todayMs: 0, weekMs: 0 })

async function loadLaunchLogs() {
  isLoadingLogs.value = true
  try {
    launchLogs.value = await window.api.getLaunchLogs(80)
  } finally {
    isLoadingLogs.value = false
  }
}

async function loadPlaytime() {
  const sessions = await window.api.getPlaytimeSessions(undefined, 0)
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const weekStartDate = new Date(todayStart)
  const day = weekStartDate.getDay() || 7
  weekStartDate.setDate(weekStartDate.getDate() - day + 1)
  const weekStart = weekStartDate.getTime()
  totalPlaytime.totalMs = sessions.reduce((sum, session) => sum + session.durationMs, 0)
  totalPlaytime.todayMs = sessions.reduce((sum, session) => sum + Math.max(0, (session.endedAt ?? Date.now()) - Math.max(session.startedAt, todayStart)), 0)
  totalPlaytime.weekMs = sessions.reduce((sum, session) => sum + Math.max(0, (session.endedAt ?? Date.now()) - Math.max(session.startedAt, weekStart)), 0)
}

function formatDuration(milliseconds: number): string {
  const totalMinutes = Math.max(0, Math.floor(milliseconds / 60000))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return hours > 0 ? `${hours}\u5c0f\u65f6 ${String(minutes).padStart(2, '0')}\u5206` : `${minutes}\u5206\u949f`
}

function formatLogTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', { hour12: false })
}

function gameName(gameId: string): string {
  return store.getGameById(gameId)?.name || gameId
}

onMounted(() => { void loadLaunchLogs(); void loadPlaytime() })
</script>

<style scoped>
.section-title {
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 600;
}

.history-section { margin-top: 2px; }
.playtime-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
.playtime-card { padding: 10px; border: 1px solid rgba(255,255,255,.08); border-radius: 8px; background: rgba(255,255,255,.035); }
.playtime-card span { display: block; color: var(--text-tertiary); font-size: 11px; }
.playtime-card strong { display: block; margin-top: 4px; color: var(--text-primary); font-size: 15px; }

.launch-log-section {
  margin-top: 32px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  padding-top: 16px;
}

.launch-log-section > summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 13px;
  user-select: none;
}

.launch-log-section[open] > summary {
  color: var(--accent-cyan);
  margin-bottom: 12px;
}

.log-refresh-btn {
  width: 28px;
  height: 28px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-muted);
  cursor: pointer;
  font-size: 17px;
  line-height: 1;
  border-color: var(--border-subtle);
}

.log-refresh-btn:hover {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.09);
}

.log-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.log-entry {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 9px 10px;
  border: 1px solid rgba(214, 255, 75, 0.12);
  border-radius: var(--radius-sm);
  background: rgba(214, 255, 75, 0.05);
  border-color: rgba(214, 255, 75, 0.14);
}

.log-entry.failed {
  border-color: rgba(255, 107, 120, 0.18);
  background: rgba(255, 107, 120, 0.05);
}

.log-status {
  min-width: 32px;
  color: var(--accent-red);
  font-size: 11px;
  font-weight: 600;
}

.log-status.success {
  color: var(--accent-green);
}

.log-main {
  min-width: 0;
  flex: 1;
}

.log-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 500;
}

.log-source {
  color: var(--text-muted);
  font-size: 10px;
  font-weight: 400;
}

.log-meta,
.log-error,
.log-empty {
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.5;
}

.log-error {
  color: #ff9a9a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.log-empty {
  padding: 16px 0 4px;
  text-align: center;
}

.launch-log-section {
  border-top-color: var(--border-subtle);
}

.log-status,
.log-error {
  color: var(--accent-red);
}
</style>
