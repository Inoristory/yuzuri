<template>
  <Transition name="float">
    <div v-if="isActive" class="fp-overlay">
      <div class="fp-container">
        <div class="fp-header">
          <div class="fp-title-row">
            <svg class="fp-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="10" cy="10" r="8" />
              <polyline points="8,7 12,10 8,13" />
            </svg>
            <span class="fp-title">{{ gameName }}</span>
            <span class="fp-status">{{ isPaused ? '已暂停' : statusText }}</span>
          </div>
          <button class="fp-close" @click="handleCancel" title="取消下载">
            &times;
          </button>
        </div>

        <div class="fp-body">
          <div class="fp-bar-track">
            <div class="fp-bar-fill" :style="{ width: barPercent + '%' }" />
            <div class="fp-bar-glint" />
          </div>

          <div class="fp-stats">
            <div class="fp-stat-row">
              <div class="fp-stat-col">
                <span class="fp-stat-value">{{ currentPercent }}</span>
                <span class="fp-stat-label">进度</span>
              </div>
              <div class="fp-stat-col">
                <span class="fp-stat-value">{{ currentGb }}</span>
                <span class="fp-stat-label">下载</span>
              </div>
              <div class="fp-stat-col">
                <span class="fp-stat-value">{{ currentSpeed }}</span>
                <span class="fp-stat-label">速度</span>
              </div>
              <div class="fp-stat-col">
                <span class="fp-stat-value">{{ currentFiles }}</span>
                <span class="fp-stat-label">文件</span>
              </div>
              <div class="fp-stat-col">
                <span class="fp-stat-value">{{ currentEta }}</span>
                <span class="fp-stat-label">剩余时间</span>
              </div>
            </div>
          </div>

          <div class="fp-phase-bar">
            <div
              v-for="(phase, i) in phases"
              :key="i"
              class="fp-phase-dot"
              :class="{ active: i === currentPhaseIndex, done: i < currentPhaseIndex }"
            />
            <div class="fp-phase-label">{{ currentPhaseLabel }}</div>
          </div>
        </div>

        <div class="fp-footer">
          <button class="fp-action-btn" @click="handlePauseResume">
            <svg v-if="isPaused" viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
              <polygon points="4,2 14,8 4,14" />
            </svg>
            <svg v-else viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
              <rect x="3" y="2" width="4" height="12" rx="1" />
              <rect x="9" y="2" width="4" height="12" rx="1" />
            </svg>
            <span>{{ isPaused ? '继续' : '暂停' }}</span>
          </button>
          <button class="fp-action-btn fp-action-danger" @click="handleCancel">
            <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
              <polygon points="8,6.59 3.41,2 2,3.41 6.59,8 2,12.59 3.41,14 8,9.41 12.59,14 14,12.59 9.41,8 14,3.41 12.59,2" />
            </svg>
            <span>取消</span>
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'

const props = defineProps<{
  gameName: string
  progress: {
    phase: string
    totalBytes: number
    downloadedBytes: number
    speed: number
    filesCompleted: number
    totalFiles: number
  } | null
  isPaused: boolean
  isActive: boolean
}>()

const emit = defineEmits<{
  pause: []
  resume: []
  cancel: []
}>()

const isPaused = ref(props.isPaused)
const isActive = ref(props.isActive)

watch(() => props.isPaused, (v) => { isPaused.value = v })
watch(() => props.isActive, (v) => { isActive.value = v })

const statusText = computed(() => {
  if (!props.progress) return ''
  const p = props.progress
  if (p.phase === 'done') return '\u5df2\u5b8c\u6210'
  if (p.totalBytes <= 0) return '\u51c6\u5907\u4e2d...'
  return '\u4e0b\u8f7d\u4e2d'
})

const currentPercent = computed(() => {
  if (!props.progress || props.progress.totalBytes <= 0) return '0%'
  const ratio = props.progress.downloadedBytes / props.progress.totalBytes
  return Math.round(Math.min(1, Math.max(0, ratio)) * 100) + '%'
})

const barPercent = computed(() => {
  if (!props.progress || props.progress.totalBytes <= 0) return 0
  const ratio = props.progress.downloadedBytes / props.progress.totalBytes
  return Math.min(100, Math.max(0, Math.round(ratio * 100)))
})

const currentGb = computed(() => {
  if (!props.progress) return '0 MB'
  const downloaded = props.progress.downloadedBytes
  const total = props.progress.totalBytes
  return formatBytes(downloaded) + ' / ' + formatBytes(total)
})

const currentSpeed = computed(() => {
  if (!props.progress || props.progress.speed <= 0) return '--'
  return formatSpeed(props.progress.speed)
})

const currentFiles = computed(() => {
  if (!props.progress) return '--'
  return `${props.progress.filesCompleted} / ${props.progress.totalFiles}`
})

const currentEta = computed(() => {
  if (!props.progress || props.progress.speed <= 0 || props.progress.totalBytes <= 0) return '--'
  const remaining = Math.max(0, props.progress.totalBytes - props.progress.downloadedBytes)
  const seconds = Math.ceil(remaining / props.progress.speed)
  if (seconds < 60) return seconds + '秒'
  if (seconds < 3600) return Math.ceil(seconds / 60) + '分钟'
  return Math.ceil(seconds / 3600) + '小时'
})

const phases = ['下载', '验证', '解压']
const currentPhaseIndex = computed(() => {
  if (!props.progress) return 0
  const phaseMap: Record<string, number> = { download: 0, verify: 1, extract: 2, done: 2 }
  return phaseMap[props.progress.phase] ?? 0
})

const currentPhaseLabel = computed(() => {
  if (!props.progress) return ''
  const labelMap: Record<string, string> = {
    download: '正在下载...',
    verify: '正在验证文件...',
    extract: '??????...',
    done: '\u4e0b\u8f7d\u5b8c\u6210'
  }
  return labelMap[props.progress.phase] ?? ''
})

function handlePauseResume() {
  if (isPaused.value) {
    emit('resume')
  } else {
    emit('pause')
  }
}

function handleCancel() {
  emit('cancel')
}

function formatBytes(bytes: number): string {
  if (bytes >= 1_073_741_824) return (bytes / 1_073_741_824).toFixed(2) + ' GB'
  if (bytes >= 1_048_576) return (bytes / 1_048_576).toFixed(2) + ' MB'
  return (bytes / 1024).toFixed(2) + ' KB'
}

function formatSpeed(bytesPerSec: number): string {
  if (bytesPerSec >= 1_073_741_824) return (bytesPerSec / 1_073_741_824).toFixed(2) + ' GB/s'
  if (bytesPerSec >= 1_048_576) return (bytesPerSec / 1_048_576).toFixed(2) + ' MB/s'
  if (bytesPerSec >= 1024) return (bytesPerSec / 1024).toFixed(2) + ' KB/s'
  return bytesPerSec.toFixed(0) + ' B/s'
}
</script>

<style scoped>
.fp-overlay {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 1001;
  max-width: 380px;
  width: 380px;
}

.fp-container {
  background: var(--bg-secondary, #10161c);
  border: 1px solid var(--border-strong, rgba(212, 227, 238, 0.18));
  border-radius: var(--radius-lg, 14px);
  box-shadow: 0 22px 56px rgba(0, 0, 0, 0.5);
  overflow: hidden;
}

.fp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px 0;
}

.fp-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.fp-icon {
  width: 18px;
  height: 18px;
  color: var(--accent-cyan, #7ad7e5);
  flex-shrink: 0;
}

.fp-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #f4f7f8);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.fp-status {
  font-size: 11px;
  color: var(--accent-cyan, #7ad7e5);
  flex-shrink: 0;
}

.fp-close {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: var(--radius-sm, 6px);
  background: transparent;
  color: var(--text-tertiary, #93a0aa);
  cursor: pointer;
  font-size: 18px;
  flex-shrink: 0;
  transition: background var(--transition-fast, 0.15s ease), color var(--transition-fast, 0.15s ease);
}

.fp-close:hover {
  background: var(--bg-hover-strong, rgba(255, 255, 255, 0.1));
  color: var(--text-primary, #f4f7f8);
}

.fp-body {
  padding: 14px 18px 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.fp-bar-track {
  position: relative;
  height: 4px;
  background: var(--bg-elevated, #202b34);
  border-radius: 2px;
  overflow: hidden;
}

.fp-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--accent-cyan, #7ad7e5), var(--accent-teal, #4cc9f0));
  border-radius: 2px;
  transition: width 0.4s ease;
}

.fp-bar-glint {
  display: none;
}

.fp-stats {
  margin-top: 2px;
}

.fp-stat-row {
  display: flex;
  justify-content: space-between;
  gap: 4px;
}

.fp-stat-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.fp-stat-value {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary, #f4f7f8);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.fp-stat-label {
  font-size: 10px;
  color: var(--text-tertiary, #93a0aa);
  white-space: nowrap;
}

.fp-phase-bar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.fp-phase-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--bg-elevated, #202b34);
  transition: background var(--transition-fast, 0.15s ease);
}

.fp-phase-dot.active {
  background: var(--accent-cyan, #7ad7e5);
  box-shadow: 0 0 6px rgba(122, 215, 229, 0.5);
}

.fp-phase-dot.done {
  background: var(--accent-teal, #4cc9f0);
}

.fp-phase-label {
  font-size: 11px;
  color: var(--text-tertiary, #93a0aa);
  margin-left: auto;
}

.fp-footer {
  display: flex;
  gap: 8px;
  padding: 0 18px 14px;
}

.fp-action-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 12px;
  border: 1px solid var(--border-strong, rgba(212, 227, 238, 0.18));
  border-radius: var(--radius-md, 10px);
  background: var(--bg-elevated, #202b34);
  color: var(--text-primary, #f4f7f8);
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  transition: background var(--transition-fast, 0.15s ease), border-color var(--transition-fast, 0.15s ease);
}

.fp-action-btn:hover {
  background: var(--bg-hover-strong, rgba(255, 255, 255, 0.1));
  border-color: var(--border-focus, rgba(122, 215, 229, 0.58));
}

.fp-action-danger:hover {
  border-color: var(--accent-red, #ff6b78);
  color: var(--accent-red, #ff6b78);
}

.float-enter-active {
  transition: opacity 0.25s ease, transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

.float-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.float-enter-from {
  opacity: 0;
  transform: translateY(16px) scale(0.96);
}

.float-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.98);
}
</style>
