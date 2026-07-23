<template>
  <div class="log-overlay">
    <div class="log-header">
      <span class="log-title">📋 日志</span>
      <span class="log-count">{{ logs.length }}</span>
      <span class="log-errors" v-if="errorCount">• {{ errorCount }} 条错误</span>
      <div class="log-spacer"></div>
      <select v-model="levelFilter" class="log-filter">
        <option value="ALL">全部</option>
        <option value="ERROR">仅错误</option>
        <option value="WARN">警告+错误</option>
        <option value="INFO">信息+警告+错误</option>
        <option value="DEBUG">调试</option>
      </select>
      <button class="log-btn" @click="clear" data-tooltip="清除">✕</button>
    </div>
    <div class="log-body" ref="logBody" @scroll="onScroll">
      <div v-if="displayed.length === 0" class="log-empty">暂无日志</div>
      <div v-for="entry in displayed" :key="`${entry.timestamp}-${entry.message}`" class="log-line" :class="'l-' + entry.level.toLowerCase()">
        <span class="log-time">{{ fmtTime(entry.timestamp) }}</span>
        <span class="log-level">{{ entry.level }}</span>
        <span class="log-module">{{ entry.module }}</span>
        <span class="log-msg">{{ entry.message }}</span>
        <span class="log-data" v-if="entry.data">{{ entry.data }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import type { LogEntry } from '../types/electron'

const logs = ref<LogEntry[]>([])
const levelFilter = ref('ALL')
const logBody = ref<HTMLElement | null>(null)
let autoScroll = true
let cleanup: (() => void) | null = null

const errorCount = computed(() => logs.value.filter(l => l.level === 'ERROR').length)

const displayed = computed(() => {
  if (levelFilter.value === 'ALL') return logs.value
  const ranks: Record<string, number> = { ERROR: 0, WARN: 1, INFO: 2, DEBUG: 3 }
  const min = ranks[levelFilter.value] ?? 0
  return logs.value.filter(l => (ranks[l.level] ?? 0) <= min)
})

function fmtTime(ts: string) {
  const d = new Date(ts)
  return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function clear() { logs.value = [] }

function onScroll() {
  const el = logBody.value
  if (!el) return
  autoScroll = el.scrollHeight - el.scrollTop - el.clientHeight < 40
}

function append(entry: LogEntry) {
  logs.value.push(entry)
  if (logs.value.length > 1000) logs.value = logs.value.slice(-800)
  if (autoScroll) nextTick(() => { if (logBody.value) logBody.value.scrollTop = logBody.value.scrollHeight })
}

onMounted(async () => {
  try {
    const recent = await window.api.getAppLogs(100)
    recent.forEach(e => logs.value.push(e))
  } catch { /* ignore */ }
  cleanup = window.api.onLogEntry(append)
})
onUnmounted(() => cleanup?.())
</script>

<style scoped>
.log-overlay {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  height: 260px;
  z-index: 900;
  background: #0d0f1a;
  border-top: 1px solid rgba(255,255,255,0.08);
  display: flex;
  flex-direction: column;
  font-family: 'Cascadia Code', 'Fira Code', 'Consolas', monospace;
  font-size: 12px;
  box-shadow: 0 -8px 32px rgba(0,0,0,0.5);
}

.log-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 12px;
  background: #12152a;
  flex-shrink: 0;
  user-select: none;
}

.log-title {
  color: #888;
  font-size: 11px;
  letter-spacing: 1px;
}

.log-count {
  color: #666;
  font-size: 10px;
  background: #1a1d35;
  padding: 0 6px;
  border-radius: 6px;
}

.log-errors {
  color: #f55;
  font-size: 10px;
}

.log-spacer { flex: 1; }

.log-filter {
  background: #1a1d35;
  color: #bbb;
  border: 1px solid #282d4a;
  border-radius: 3px;
  padding: 1px 6px;
  font-size: 10px;
  font-family: inherit;
  cursor: pointer;
}

.log-btn {
  background: none;
  border: none;
  color: #555;
  cursor: pointer;
  padding: 2px 6px;
  font-size: 13px;
  line-height: 1;
}
.log-btn:hover { color: #f66; }

.log-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 3px 0;
}

.log-empty {
  color: #444;
  padding: 20px;
  text-align: center;
  font-size: 11px;
}

.log-line {
  display: flex;
  gap: 6px;
  padding: 1px 10px;
  line-height: 1.6;
  align-items: baseline;
}
.log-line:hover { background: rgba(255,255,255,0.02); }

.log-time {
  color: #555;
  flex-shrink: 0;
  width: 60px;
}
.log-level {
  flex-shrink: 0;
  width: 42px;
  font-weight: 700;
  font-size: 10px;
}
.log-module {
  color: #5a9;
  flex-shrink: 0;
  width: 64px;
  font-size: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.log-msg {
  color: #d0d0d0;
  min-width: 0;
  word-break: break-word;
}
.log-data {
  color: #776;
  font-size: 10px;
  flex-shrink: 0;
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.l-debug .log-level { color: #555; }
.l-info .log-level { color: #5af; }
.l-warn .log-level { color: #fa0; }
.l-error .log-level { color: #f44; }
.l-error { background: rgba(255,60,60,0.04); }
.l-warn { background: rgba(255,180,0,0.03); }
</style>
