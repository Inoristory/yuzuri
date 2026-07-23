<template>
  <section class="app-page">
    <div class="app-page-title">
      <span class="section-label">BACKGROUNDS</span>
      <h2>自定义背景</h2>
    </div>
    <p class="page-description">管理自定义背景文件，支持图片和视频格式。导入后可设置为任意游戏的背景。</p>

    <div class="bg-actions">
      <button class="settings-action-button" :disabled="importing" @click="doImport">
        {{ importing ? '导入中…' : '导入背景文件' }}
      </button>
      <span class="file-count">{{ backgrounds.length }} 个文件</span>
    </div>

    <div v-if="backgrounds.length === 0" class="empty-state">
      还没有自定义背景文件，点击上方按钮导入。
    </div>

    <div v-else class="bg-grid">
      <div
        v-for="bg in backgrounds"
        :key="bg.fileName"
        class="bg-card"
        :class="{ 'is-video': bg.isVideo }"
      >
        <div class="bg-card-preview">
          <img
            v-if="!bg.isVideo"
            :src="bgUrl(bg.fileName)"
            alt=""
            class="bg-card-img"
            loading="lazy"
            @error="onImgError"
          />
          <div v-else class="bg-card-video-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
              <path d="M8 5v14l11-7z" fill="currentColor"/>
            </svg>
          </div>
        </div>
        <div class="bg-card-info">
          <span class="bg-card-name" :data-tooltip="bg.fileName">{{ bg.fileName }}</span>
          <span class="bg-card-meta">{{ formatSize(bg.fileSize) }}</span>
        </div>
        <button class="bg-card-delete" data-tooltip="删除" @click="doDelete(bg.fileName)">
          <svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import type { BackgroundFileItem } from '../types/background'

const backgrounds = ref<BackgroundFileItem[]>([])
const importing = ref(false)

async function load() {
  backgrounds.value = await window.api.getCustomBackgrounds()
}

function bgUrl(fileName: string): string {
  return `api://backgrounds/${fileName}`
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function onImgError(e: Event) {
  const img = e.target as HTMLImageElement
  img.style.display = 'none'
}

async function doImport() {
  importing.value = true
  try {
    const result = await window.api.importCustomBackground()
    if (result) await load()
  } finally {
    importing.value = false
  }
}

async function doDelete(fileName: string) {
  const ok = await window.api.deleteCustomBackground(fileName)
  if (ok) await load()
}

onMounted(load)
</script>

<style scoped>
.bg-actions {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}
.file-count {
  font-size: 12px;
  color: var(--text-muted);
}
.empty-state {
  padding: 40px 20px;
  text-align: center;
  color: var(--text-tertiary);
  border: 1px dashed var(--border-subtle);
  border-radius: var(--radius-sm);
}
.bg-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 12px;
}
.bg-card {
  position: relative;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: rgba(255,255,255,0.03);
  transition: border-color var(--transition-fast);
}
.bg-card:hover {
  border-color: var(--accent-cyan-dim, rgba(122,215,229,0.35));
}
.bg-card-preview {
  aspect-ratio: 16 / 9;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: rgba(0,0,0,0.3);
}
.bg-card-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.bg-card-video-icon {
  color: var(--text-tertiary);
  opacity: 0.6;
}
.bg-card-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
}
.bg-card-name {
  font-size: 11px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bg-card-meta {
  font-size: 10px;
  color: var(--text-muted);
}
.bg-card-delete {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 4px;
  background: rgba(0,0,0,0.5);
  color: var(--text-tertiary);
  cursor: pointer;
  opacity: 0;
  transition: opacity var(--transition-fast), color var(--transition-fast);
}
.bg-card:hover .bg-card-delete,
.bg-card-delete:focus-visible {
  opacity: 1;
}
.bg-card-delete:hover {
  color: var(--accent-red);
}
</style>
