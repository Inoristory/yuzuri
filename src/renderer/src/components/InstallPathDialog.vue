<template>
  <transition name="dialog">
    <div v-if="show" class="dialog-overlay" @click.self="$emit('close')">
      <div class="dialog-panel">
        <div class="dialog-header">
          <h2>{{ game?.company === 'miHoYo' ? '安装游戏' : '定位游戏' }}</h2>
          <p class="dialog-subtitle">{{ game?.name }}</p>
        </div>

        <div class="dialog-body">
          <div class="path-section">
            <label class="field-label">目标路径</label>
            <div class="path-input-row">
              <input
                class="path-input"
                :value="installPath"
                readonly
                @click="handleBrowse"
              />
              <button class="browse-btn" @click="handleBrowse">
                更改
              </button>
            </div>
          </div>

          <div v-if="diskSpace" class="disk-info">
            <div class="disk-row">
              <span class="disk-label">解压所需空间</span>
              <span class="disk-value required">{{ formatBytes(requiredBytes) }}</span>
            </div>
            <div class="disk-row">
              <span class="disk-label">可用空间</span>
              <span class="disk-value" :class="{ insufficient: diskSpace.total > 0 && diskSpace.free < requiredBytes }">
                {{ formatBytes(diskSpace.free) }}
              </span>
            </div>
            <div v-if="diskSpace.total > 0 && diskSpace.free < requiredBytes" class="disk-warning">
              磁盘空间不足，请选择其他路径
            </div>
          </div>

        </div>

        <div class="dialog-footer">
          <button class="btn-secondary" @click="$emit('close')">
            取消
          </button>
          <button
            class="btn-primary"
            :disabled="!installPath || diskSpaceInsufficient"
            @click="handleConfirm"
          >
            开始安装
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue'

import type { GameInfo } from '../types/game'

const props = defineProps<{
  show: boolean
  game: GameInfo | null
  defaultPath: string
  requiredBytes: number
}>()

const emit = defineEmits<{
  close: []
  confirm: [path: string]
}>()

const installPath = ref(normalizeDefaultPath(props.defaultPath))
const diskSpace = ref<{ free: number; total: number } | null>(null)
let diskSpaceRequestId = 0
const diskSpaceInsufficient = computed(() => diskSpace.value !== null && diskSpace.value.total > 0 && diskSpace.value.free < props.requiredBytes)

function normalizeDefaultPath(value: string): string {
  const separator = String.fromCharCode(92)
  let base = value.trim()
  while (base.endsWith('/') || base.endsWith(separator)) base = base.slice(0, -1)
  const gameId = props.game?.id
  if (!base || !gameId) return base
  const lastSlash = Math.max(base.lastIndexOf('/'), base.lastIndexOf(separator))
  const lastSegment = base.slice(lastSlash + 1).toLowerCase()
  return lastSegment === gameId.toLowerCase() ? base : base + separator + gameId
}
const parentPath = computed(() => {
  if (!installPath.value) return ''
  const idx = installPath.value.replace(/[\\/]+$/, '').lastIndexOf('\\')
  return idx > 0 ? installPath.value.substring(0, idx) : ''
})

watch(() => props.defaultPath, (val) => {
  installPath.value = normalizeDefaultPath(val)
})

watch(() => props.show, (visible) => {
  if (visible) {
    installPath.value = normalizeDefaultPath(props.defaultPath)
  }
})

watch(parentPath, async (path) => {
  const requestId = ++diskSpaceRequestId
  diskSpace.value = null
  if (!path) return

  try {
    const result = await window.api.getDiskSpace(path)
    if (requestId === diskSpaceRequestId) diskSpace.value = result
  } catch {
    if (requestId === diskSpaceRequestId) diskSpace.value = null
  }
}, { immediate: true })

async function handleBrowse() {
  const result = await window.api.openFolderDialog()
  if (result && props.game?.id) {
    const parent = result.replace(/[\\/]+$/, '')
    installPath.value = parent + '\\' + props.game.id
  }
}

function handleConfirm() {
  if (!installPath.value) return
  emit('confirm', installPath.value)
}

function formatBytes(bytes: number): string {
  if (bytes >= 1_073_741_824) return (bytes / 1_073_741_824).toFixed(2) + ' GB'
  if (bytes >= 1_048_576) return (bytes / 1_048_576).toFixed(2) + ' MB'
  return (bytes / 1024).toFixed(2) + ' KB'
}
</script>

<style scoped>
.dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
}

.dialog-panel {
  width: 480px;
  max-width: 90vw;
  background: var(--bg-secondary, #10161c);
  border: 1px solid var(--border-strong, rgba(212, 227, 238, 0.18));
  border-radius: var(--radius-lg, 14px);
  box-shadow: var(--shadow-panel, 0 22px 56px rgba(0, 0, 0, 0.38));
  overflow: hidden;
}

.dialog-header {
  padding: 24px 28px 0;
}

.dialog-header h2 {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary, #f4f7f8);
  margin: 0;
}

.dialog-subtitle {
  font-size: 13px;
  color: var(--text-tertiary, #93a0aa);
  margin: 6px 0 0;
}

.dialog-body {
  padding: 20px 28px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary, #d3dbe0);
  margin-bottom: 6px;
  display: block;
}

.path-input-row {
  display: flex;
  gap: 8px;
}

.path-input {
  flex: 1;
  padding: 10px 12px;
  border: 1px solid var(--border-subtle, rgba(212, 227, 238, 0.10));
  border-radius: var(--radius-sm, 6px);
  background: var(--bg-primary, #090c10);
  color: var(--text-primary, #f4f7f8);
  font-size: 13px;
  cursor: pointer;
  user-select: none;
}

.browse-btn {
  padding: 10px 18px;
  border: 1px solid var(--border-strong, rgba(212, 227, 238, 0.18));
  border-radius: var(--radius-sm, 6px);
  background: var(--bg-elevated, #202b34);
  color: var(--text-primary, #f4f7f8);
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  transition: background var(--transition-fast, 0.15s ease), border-color var(--transition-fast, 0.15s ease);
}

.browse-btn:hover {
  background: var(--bg-hover-strong, rgba(255, 255, 255, 0.1));
  border-color: var(--border-focus, rgba(122, 215, 229, 0.58));
}

.disk-info {
  background: var(--bg-card, #161e26);
  border-radius: var(--radius-sm, 6px);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.disk-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.disk-label {
  font-size: 13px;
  color: var(--text-tertiary, #93a0aa);
}

.disk-value {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary, #f4f7f8);
  font-variant-numeric: tabular-nums;
}

.disk-value.required {
  color: var(--accent-cyan, #7ad7e5);
}

.disk-value.insufficient {
  color: var(--accent-red, #ff6b78);
}

.disk-warning {
  font-size: 12px;
  color: var(--accent-red, #ff6b78);
  margin-top: 2px;
}

.checkbox-row {
  padding-top: 4px;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--text-secondary, #d3dbe0);
  cursor: pointer;
}

.checkbox-label input[type="checkbox"] {
  width: 16px;
  height: 16px;
  accent-color: var(--accent-cyan, #7ad7e5);
  cursor: pointer;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 0 28px 24px;
}

.btn-secondary {
  padding: 10px 24px;
  border: 1px solid var(--border-strong, rgba(212, 227, 238, 0.18));
  border-radius: var(--radius-md, 10px);
  background: transparent;
  color: var(--text-secondary, #d3dbe0);
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  transition: background var(--transition-fast, 0.15s ease);
}

.btn-secondary:hover {
  background: var(--bg-hover, rgba(255, 255, 255, 0.06));
}

.btn-primary {
  padding: 10px 24px;
  border: none;
  border-radius: var(--radius-md, 10px);
  background: var(--accent-cyan, #7ad7e5);
  color: #090c10;
  cursor: pointer;
  font-size: 14px;
  font-weight: 700;
  transition: opacity var(--transition-fast, 0.15s ease);
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.9;
}

.btn-primary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.dialog-enter-active, .dialog-leave-active {
  transition: opacity 0.2s ease;
}

.dialog-leave-active .dialog-panel {
  transition: transform 0.2s ease, opacity 0.2s ease;
}

.dialog-enter-from, .dialog-leave-to {
  opacity: 0;
}

.dialog-enter-from .dialog-panel {
  transform: scale(0.96);
}

.dialog-leave-to .dialog-panel {
  transform: scale(0.96);
  opacity: 0;
}
</style>
