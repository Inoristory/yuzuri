<template>
  <div class="gbc-content">
        <section class="gbc-group">
          <div class="gbc-group-title">背景类型</div>
          <div class="gbc-types">
            <label class="gbc-opt" :class="{ on: localBgType === 'auto' }">
              <input type="radio" name="bgtype" value="auto" v-model="localBgType" @change="save" />
              <span>自动</span>
            </label>
            <label class="gbc-opt" :class="{ on: localBgType === 'video' }">
              <input type="radio" name="bgtype" value="video" v-model="localBgType" @change="save" />
              <span>动态</span>
            </label>
            <label class="gbc-opt" :class="{ on: localBgType === 'static' }">
              <input type="radio" name="bgtype" value="static" v-model="localBgType" @change="save" />
              <span>静态</span>
            </label>
            <label class="gbc-opt" :class="{ on: localBgType === 'custom' }">
              <input type="radio" name="bgtype" value="custom" v-model="localBgType" @change="save" />
              <span>自定义</span>
            </label>
          </div>
        </section>

        <section v-if="localBgType === 'custom'" class="gbc-group">
          <div class="gbc-group-title">自定义背景</div>
          <div v-if="backgrounds.length === 0" class="gbc-empty">暂无导入的背景文件</div>
          <div v-else class="gbc-file-list">
            <label
              v-for="bg in backgrounds"
              :key="bg.fileName"
              class="gbc-file-row"
              :class="{ selected: bg.fileName === localCustomFile }"
            >
              <input
                type="radio"
                name="custombg"
                :value="bg.fileName"
                v-model="localCustomFile"
                @change="save"
              />
              <span class="gbc-file-name" :data-tooltip="bg.fileName">{{ bg.fileName }}</span>
              <span v-if="bg.isVideo" class="gbc-file-badge">视频</span>
            </label>
          </div>
          <button class="gbc-import-btn" :disabled="importing" @click="doImport">
            导入新背景
          </button>
        </section>

        <section class="gbc-group">
          <div class="gbc-group-title">视频音量</div>
          <label class="gbc-range">
            <span>{{ localVolume }}%</span>
            <input v-model.number="localVolume" type="range" min="0" max="100" step="1" @change="saveVolume" />
          </label>
        </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useGameStore } from '../stores/game'
import type { BackgroundFileItem, BackgroundType } from '../types/background'

const store = useGameStore()

const gameId = computed(() => store.currentGame?.id || '')

const backgrounds = ref<BackgroundFileItem[]>([])
const importing = ref(false)

const localBgType = ref<BackgroundType>('auto')
const localCustomFile = ref<string | null>(null)
const localVolume = ref(0)

function loadConfig() {
  if (!gameId.value) return
  const cfg = store.getBackgroundConfig(gameId.value)
  localBgType.value = cfg.bgType
  localCustomFile.value = cfg.customBgFile
  localVolume.value = cfg.bgVolume
}

watch(gameId, () => {
  loadConfig()
  loadBackgrounds()
}, { immediate: true })

function save() {
  if (!gameId.value) return
  store.setBackgroundConfig(gameId.value, {
    bgType: localBgType.value,
    customBgFile: localBgType.value === 'custom' ? localCustomFile.value : null,
    enableCustomBg: localBgType.value === 'custom',
    bgVolume: localVolume.value,
  })
}

function saveVolume() {
  if (!gameId.value) return
  store.setBackgroundConfig(gameId.value, { bgVolume: localVolume.value })
}

async function loadBackgrounds() {
  try {
    backgrounds.value = await window.api.getCustomBackgrounds()
  } catch {
    backgrounds.value = []
  }
}

async function doImport() {
  importing.value = true
  try {
    const result = await window.api.importCustomBackground()
    if (result) {
      await loadBackgrounds()
      localCustomFile.value = result.fileName
      save()
    }
  } finally {
    importing.value = false
  }
}
</script>

<style scoped>
.gbc-group { margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid rgba(226,233,221,.06); }
.gbc-group:last-child { border-bottom: 0; margin-bottom: 0; padding-bottom: 0; }
.gbc-group-title { margin-bottom: 8px; font: 10px Consolas, monospace; color: var(--accent-orange); letter-spacing: 1px; }

.gbc-types { display: flex; flex-wrap: wrap; gap: 6px; }
.gbc-opt {
  min-width: 48px; min-height: 30px; display: flex; align-items: center; justify-content: center;
  padding: 0 12px; border: 1px solid rgba(226,233,221,.12); border-radius: 6px;
  background: rgba(255,255,255,.03); color: var(--text-secondary); font-size: 11px; font-weight: 600;
  cursor: pointer; transition: all .12s;
}
.gbc-opt input { position: absolute; opacity: 0; pointer-events: none; }
.gbc-opt.on { border-color: var(--accent-green); background: rgba(143,183,166,.12); color: var(--accent-green-strong); }

.gbc-empty { padding: 12px 0; color: var(--text-tertiary); font-size: 11px; text-align: center; }

.gbc-file-list { display: flex; flex-direction: column; gap: 4px; max-height: 180px; overflow-y: auto; margin-bottom: 10px; }
.gbc-file-row {
  display: flex; align-items: center; gap: 8px; padding: 6px 8px;
  border: 1px solid transparent; border-radius: 6px; font-size: 11px; cursor: pointer;
}
.gbc-file-row input { position: absolute; opacity: 0; pointer-events: none; }
.gbc-file-row:hover { background: rgba(255,255,255,.04); }
.gbc-file-row.selected { border-color: rgba(143,183,166,.3); background: rgba(143,183,166,.08); }
.gbc-file-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; color: var(--text-secondary); }
.gbc-file-badge { font-size: 9px; padding: 1px 5px; border-radius: 4px; background: rgba(122,215,229,.15); color: var(--accent-cyan); }

.gbc-import-btn {
  width: 100%; min-height: 32px; border: 1px dashed rgba(226,233,221,.2); border-radius: 6px;
  background: transparent; color: var(--text-tertiary); font-size: 11px; cursor: pointer;
}
.gbc-import-btn:hover:not(:disabled) { border-color: rgba(143,183,166,.3); color: var(--accent-green); }
.gbc-import-btn:disabled { opacity: .5; cursor: wait; }

.gbc-range { display: flex; align-items: center; gap: 12px; }
.gbc-range span { min-width: 32px; font-size: 12px; font-family: Consolas, monospace; color: var(--text-secondary); }
.gbc-range input[type=range] { flex: 1; accent-color: var(--accent-green); height: 14px; }
</style>
