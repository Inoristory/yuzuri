<template>
  <div class="library-section">
    <div class="content-caption">{{ section === 'games' ? '\u6e38\u620f\u5e93\u4e0e\u7ef4\u62a4' : '\u542f\u52a8\u9009\u9879' }}</div>
    <div v-for="company in store.companies" :key="company.id" class="company-group">
      <div class="company-header">
        <span class="company-name">{{ company.name }}</span>
        <span class="company-en">{{ company.nameEn }}</span>
      </div>
      <div v-for="game in company.games" :key="game.id" class="game-row">
        <div class="game-icon-small" :class="game.id">{{ game.name.charAt(0) }}</div>
        <div class="game-path-info">
          <div class="game-title-line">
            <span class="game-name">{{ game.name }}</span>
            <span v-if="section === 'games' && playtimeSummary[game.id]" class="playtime-inline">
              累计 {{ formatDuration(playtimeSummary[game.id].totalMs) }}
            </span>
          </div>
          <span class="game-path" :class="{ custom: store.customPaths[game.id], detected: !store.customPaths[game.id] && store.gamePaths[game.id], invalid: store.invalidPaths[game.id] }">
            {{ displayPath(game.id) }}
          </span>
          <div v-if="section === 'games'" class="maintenance-actions">
            <button class="maintenance-btn" :disabled="maintenanceState[game.id]?.busy" @click="checkUpdate(game.id)">
              {{ maintenanceState[game.id]?.checking ? '\u68c0\u67e5\u4e2d\u2026' : '\u68c0\u67e5\u66f4\u65b0' }}
            </button>
            <button v-if="maintenanceState[game.id]?.updateAvailable" class="maintenance-btn update" :disabled="maintenanceState[game.id]?.busy" @click="updateGame(game.id)">
              {{ maintenanceState[game.id]?.action === 'update' && maintenanceState[game.id]?.busy ? '\u66f4\u65b0\u4e2d\u2026' : '\u66f4\u65b0\u6e38\u620f' }}
            </button>
            <button class="maintenance-btn" :disabled="maintenanceState[game.id]?.busy || !store.gamePaths[game.id]" @click="repairGame(game.id)">
              {{ maintenanceState[game.id]?.action === 'repair' && maintenanceState[game.id]?.busy ? '\u4fee\u590d\u4e2d\u2026' : '\u4fee\u590d\u6e38\u620f' }}
            </button>
            <button class="maintenance-btn danger" :disabled="maintenanceState[game.id]?.busy" @click="reinstallGame(game.id)">
              {{ maintenanceState[game.id]?.action === 'reinstall' && maintenanceState[game.id]?.busy ? '\u91cd\u88c5\u4e2d\u2026' : '\u91cd\u88c5\u6e38\u620f' }}
            </button>
            <button v-if="store.gamePaths[game.id] && !store.invalidPaths[game.id]" class="maintenance-btn danger uninstall" :disabled="maintenanceState[game.id]?.busy" @click="uninstallGame(game.id)">
              {{ maintenanceState[game.id]?.action === 'uninstall' && maintenanceState[game.id]?.busy ? '\u5378\u8f7d\u4e2d\u2026' : '\u5378\u8f7d\u6e38\u620f' }}
            </button>
          </div>
          <span v-if="section === 'games' && maintenanceState[game.id]?.message" class="maintenance-message" :class="{ error: maintenanceState[game.id]?.error }">
            {{ maintenanceState[game.id]?.message }}
          </span>
          <details v-if="section === 'launch'" class="advanced-options" :open="Boolean(store.launchArgs[game.id] || getOption(game.id, 'popupWindow') || getOption(game.id, 'useD3d12'))">
            <summary>高级启动选项</summary>
            <div class="preset-row">
              <select class="preset-select" :value="store.activePresets[game.id] || ''" @change="applyPreset(game.id, ($event.target as HTMLSelectElement).value)">
                <option value="">当前配置</option>
                <option v-for="name in Object.keys(store.launchPresets[game.id] || {})" :key="name" :value="name">{{ name }}</option>
              </select>
              <input v-model="presetNames[game.id]" class="preset-input" placeholder="预设名称" @keydown.enter="savePreset(game.id)" />
              <button class="preset-save" @click="savePreset(game.id)">保存预设</button>
              <button v-if="store.activePresets[game.id]" class="preset-rename" title="重命名当前预设" @click="renamePreset(game.id)">重命名</button>
              <button v-if="store.activePresets[game.id]" class="preset-delete" title="删除当前预设" @click="removePreset(game.id)">✕</button>
            </div>
            <div class="args-row">
              <span class="args-label">启动参数</span>
              <input class="args-input" :value="store.launchArgs[game.id] || ''" @input="updateArgs(game.id, ($event.target as HTMLInputElement).value)" placeholder="例如: -window-mode exclusive" />
            </div>
            <div class="options-row">
              <label class="option-toggle" :class="{ active: getOption(game.id, 'popupWindow') }">
                <input type="checkbox" :checked="getOption(game.id, 'popupWindow')" @change="toggleOption(game.id, 'popupWindow', ($event.target as HTMLInputElement).checked)" />
                <span class="toggle-label">无边框窗口</span>
                <span class="toggle-desc">-popupwindow</span>
              </label>
              <label class="option-toggle" :class="{ active: getOption(game.id, 'useD3d12') }">
                <input type="checkbox" :checked="getOption(game.id, 'useD3d12')" @change="toggleOption(game.id, 'useD3d12', ($event.target as HTMLInputElement).checked)" />
                <span class="toggle-label">强制 DX12</span>
                <span class="toggle-desc">-use-d3d12</span>
              </label>
            </div>
          </details>
        </div>
        <div class="game-actions">
          <button class="browse-btn" @click="browsePath(game.id)">\u5b9a\u4f4d</button>
          <button v-if="store.customPaths[game.id]" class="clear-btn" @click="clearPath(game.id)">\u6e05\u9664</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive } from 'vue'
import { useGameStore } from '../stores/game'

const store = useGameStore()
const presetNames = reactive<Record<string, string>>({})
const props = defineProps<{ section: 'games' | 'launch' }>()
const emit = defineEmits<{ saved: [] }>()

interface MaintenanceState { busy?: boolean; checking?: boolean; updateAvailable?: boolean; action?: 'update' | 'repair' | 'reinstall' | 'uninstall'; message?: string; error?: boolean }
const maintenanceState = reactive<Record<string, MaintenanceState>>({})
const playtimeSummary = reactive<Record<string, { totalMs: number; todayMs: number; weekMs: number; lastPlayedAt: number | null }>>({})

function stateFor(gameId: string): MaintenanceState {
  if (!maintenanceState[gameId]) maintenanceState[gameId] = {}
  return maintenanceState[gameId]
}

function formatDuration(milliseconds: number): string {
  const totalMinutes = Math.max(0, Math.floor(milliseconds / 60000))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return hours > 0 ? `${hours}\u5c0f\u65f6 ${String(minutes).padStart(2, '0')}\u5206` : `${minutes}\u5206\u949f`
}

async function loadPlaytime() {
  const sessions = await window.api.getPlaytimeSessions(undefined, 0)
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const weekStartDate = new Date(todayStart)
  const day = weekStartDate.getDay() || 7
  weekStartDate.setDate(weekStartDate.getDate() - day + 1)
  const weekStart = weekStartDate.getTime()
  const summaries: Record<string, { totalMs: number; todayMs: number; weekMs: number; lastPlayedAt: number | null }> = {}
  for (const session of sessions) {
    const endedAt = session.endedAt ?? Date.now()
    const summary = summaries[session.gameId] || (summaries[session.gameId] = { totalMs: 0, todayMs: 0, weekMs: 0, lastPlayedAt: null })
    summary.totalMs += session.durationMs
    summary.todayMs += Math.max(0, endedAt - Math.max(session.startedAt, todayStart))
    summary.weekMs += Math.max(0, endedAt - Math.max(session.startedAt, weekStart))
    summary.lastPlayedAt = Math.max(summary.lastPlayedAt || 0, session.startedAt)
  }
  for (const [gameId, summary] of Object.entries(summaries)) playtimeSummary[gameId] = summary
}

onMounted(() => { void loadPlaytime() })

async function checkUpdate(gameId: string) {
  const state = stateFor(gameId)
  state.checking = true
  state.error = false
  state.message = ''
  try {
    const result = await window.api.checkGameUpdate(gameId, store.gamePaths[gameId] || undefined)
    if (result.error) {
      state.error = true
      state.message = `\u68c0\u67e5\u5931\u8d25\uff1a${result.error}`
    } else if (result.updateAvailable) {
      state.updateAvailable = true
      state.message = `\u53d1\u73b0\u65b0\u7248\u672c ${result.remoteVersion || ''}\uff08\u5f53\u524d ${result.localVersion || '\u672a\u77e5'}\uff09`
    } else {
      state.updateAvailable = false
      state.message = result.remoteVersion ? `\u5df2\u662f\u6700\u65b0\u7248\u672c ${result.remoteVersion}` : '\u6ca1\u6709\u53ef\u7528\u7684\u8fdc\u7a0b\u7248\u672c\u4fe1\u606f'
    }
  } catch (error) {
    state.error = true
    state.message = `\u68c0\u67e5\u5931\u8d25\uff1a${String(error)}`
  } finally {
    state.checking = false
  }
}

async function updateGame(gameId: string) {
  const state = stateFor(gameId)
  state.busy = true
  state.action = 'update'
  state.error = false
  state.message = '\u6b63\u5728\u4e0b\u8f7d\u5e76\u5b89\u88c5\u66f4\u65b0\u5305\uff0c\u8bf7\u52ff\u5173\u95ed\u542f\u52a8\u5668\u2026'
  try {
    const result = await window.api.updateGame(gameId, store.gamePaths[gameId] || undefined)
    state.message = result.success ? `${result.message}${result.version ? `\uff08${result.version}\uff09` : ''}` : `\u66f4\u65b0\u5931\u8d25\uff1a${result.message}`
    state.error = !result.success
    if (result.success) state.updateAvailable = false
    if (result.success && result.gamePath) await store.setGamePath(gameId, result.gamePath)
  } catch (error) {
    state.error = true
    state.message = `\u66f4\u65b0\u5931\u8d25\uff1a${String(error)}`
  } finally {
    state.busy = false
  }
}

async function repairGame(gameId: string) {
  if (!store.gamePaths[gameId]) return
  const state = stateFor(gameId)
  state.busy = true
  state.action = 'repair'
  state.error = false
  state.message = '\u6b63\u5728\u4e0b\u8f7d\u5e76\u8986\u76d6\u4fee\u590d\u5305\uff0c\u8bf7\u52ff\u5173\u95ed\u542f\u52a8\u5668\u2026'
  try {
    const result = await window.api.repairGame(gameId, store.gamePaths[gameId] || undefined)
    state.message = result.success ? `${result.message}${result.version ? `\uff08${result.version}\uff09` : ''}` : `\u4fee\u590d\u5931\u8d25\uff1a${result.message}`
    state.error = !result.success
    if (result.success && result.gamePath) await store.setGamePath(gameId, result.gamePath)
  } catch (error) {
    state.error = true
    state.message = `\u4fee\u590d\u5931\u8d25\uff1a${String(error)}`
  } finally {
    state.busy = false
  }
}

async function uninstallGame(gameId: string) {
  if (!store.gamePaths[gameId]) return
  if (!window.confirm('\u5378\u8f7d\u4f1a\u5220\u9664\u6574\u4e2a\u6e38\u620f\u5b89\u88c5\u6587\u4ef6\u5939\uff0c\u4e14\u65e0\u6cd5\u6062\u590d\uff0c\u662f\u5426\u7ee7\u7eed\uff1f')) return
  const state = stateFor(gameId)
  state.busy = true
  state.action = 'uninstall'
  state.error = false
  state.message = '\u6b63\u5728\u5378\u8f7d\u6e38\u620f\uff0c\u8bf7\u7a0d\u5019\u2026'
  try {
    const result = await window.api.uninstallGame(gameId, store.gamePaths[gameId] || undefined)
    state.message = result.success ? result.message : '\u5378\u8f7d\u5931\u8d25\uff1a' + result.message
    state.error = !result.success
    if (result.success) {
      state.updateAvailable = false
      await store.setGamePath(gameId, null)
    }
  } catch (error) {
    state.error = true
    state.message = '\u5378\u8f7d\u5931\u8d25\uff1a' + String(error)
  } finally {
    state.busy = false
  }
}

async function reinstallGame(gameId: string) {
  if (!window.confirm('\u91cd\u88c5\u4f1a\u4e0b\u8f7d\u5b8c\u6574\u6e38\u620f\u5305\u5e76\u8986\u76d6\u76ee\u6807\u6587\u4ef6\u5939\u4e2d\u7684\u540c\u540d\u6587\u4ef6\uff0c\u662f\u5426\u7ee7\u7eed\uff1f')) return
  const state = stateFor(gameId)
  state.busy = true
  state.action = 'reinstall'
  state.error = false
  state.message = '\u6b63\u5728\u51c6\u5907\u91cd\u88c5\u2026'
  try {
    const result = await window.api.reinstallGame(gameId, store.gamePaths[gameId] || undefined)
    state.message = result.success ? `${result.message}${result.version ? `\uff08${result.version}\uff09` : ''}` : `\u91cd\u88c5\u5931\u8d25\uff1a${result.message}`
    state.error = !result.success
    if (result.success && result.gamePath) await store.setGamePath(gameId, result.gamePath)
  } catch (error) {
    state.error = true
    state.message = `\u91cd\u88c5\u5931\u8d25\uff1a${String(error)}`
  } finally {
    state.busy = false
  }
}

function gameName(gameId: string): string {
  return store.getGameById(gameId)?.name || gameId
}

function displayPath(gameId: string): string {
  const custom = store.customPaths[gameId]
  if (custom) return custom
  const auto = store.gamePaths[gameId]
  return auto || '\u672a\u68c0\u6d4b\u5230'
}

function getOption(gameId: string, key: 'popupWindow' | 'useD3d12'): boolean {
  return store.launchOptions[gameId]?.[key] ?? false
}

async function toggleOption(gameId: string, key: 'popupWindow' | 'useD3d12', value: boolean) {
  if (!store.launchOptions[gameId]) {
    store.launchOptions[gameId] = { popupWindow: false, useD3d12: false }
  }
  store.launchOptions[gameId][key] = value
  await store.saveSettings()
  emit('saved')
}

async function browsePath(gameId: string) {
  const path = await window.api.openFileDialog()
  if (path) {
    await store.setGamePath(gameId, path)
    emit('saved')
  }
}

async function clearPath(gameId: string) {
  await store.setGamePath(gameId, null)
  emit('saved')
}

async function updateArgs(gameId: string, args: string) {
  store.launchArgs[gameId] = args
  await store.saveSettings()
  emit('saved')
}

function savePreset(gameId: string) {
  const name = presetNames[gameId]?.trim()
  if (!name) return
  if (store.launchPresets[gameId]?.[name] && !window.confirm('\u9884\u8bbe\u5df2\u5b58\u5728\uff0c\u662f\u5426\u8986\u76d6\u5f53\u524d\u914d\u7f6e\uff1f')) return
  store.saveLaunchPreset(gameId, name)
  presetNames[gameId] = ''
}

function renamePreset(gameId: string) {
  const oldName = store.activePresets[gameId]
  if (!oldName) return
  const nextName = window.prompt('\u8bf7\u8f93\u5165\u65b0\u7684\u9884\u8bbe\u540d\u79f0', oldName)?.trim()
  if (!nextName || nextName === oldName) return
  if (store.launchPresets[gameId]?.[nextName]) {
    window.alert('\u8be5\u540d\u79f0\u7684\u9884\u8bbe\u5df2\u5b58\u5728\u3002')
    return
  }
  store.renameLaunchPreset(gameId, oldName, nextName)
}

function applyPreset(gameId: string, name: string) {
  if (name) store.applyLaunchPreset(gameId, name)
}

function removePreset(gameId: string) {
  const name = store.activePresets[gameId]
  if (name) store.deleteLaunchPreset(gameId, name)
}
</script>

<style scoped>
.content-caption {
  margin-bottom: 14px;
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.3px;
}

.company-group {
  margin-bottom: 24px;
}

.company-group:last-child {
  margin-bottom: 0;
}

.company-header {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  border-bottom-color: var(--border-subtle);
}

.company-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.company-en {
  font-size: 12px;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 1px;
}

.playtime-inline {
  color: var(--text-tertiary);
  font-size: 11px;
}

.maintenance-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.maintenance-btn {
  padding: 5px 9px;
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 6px;
  background: rgba(255,255,255,0.05);
  color: var(--text-secondary);
  font-size: 11px;
  cursor: pointer;
}

.maintenance-btn:hover:not(:disabled) { border-color: var(--accent-cyan); color: var(--text-primary); }
.maintenance-btn.update { border-color: rgba(214, 255, 75, .4); background: var(--accent-green-dim); color: var(--accent-green); }
.maintenance-btn.danger { border-color: rgba(255, 107, 120, .2); color: #ff9da7; }
.maintenance-btn.danger:hover:not(:disabled) { border-color: #ff7a7a; color: #ffb1b1; }
.maintenance-btn:disabled { opacity: .45; cursor: not-allowed; }
.maintenance-message { display: block; margin-top: 6px; color: var(--accent-green); font-size: 11px; }
.maintenance-message.error { color: #ff9b9b; }

.game-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 13px 14px;
  border-radius: var(--radius-md);
  background: rgba(255, 255, 255, 0.035);
  margin-bottom: 8px;
  transition: background var(--transition-fast), border-color var(--transition-fast);
  border: 1px solid transparent;
}

.game-row:hover {
  background: rgba(255, 255, 255, 0.06);
  border-color: var(--border-subtle);
}

.game-icon-small {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 700;
  color: #ffffff;
  flex-shrink: 0;
  margin-top: 4px;
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.game-icon-small.honkai3 { background: linear-gradient(135deg, var(--accent-orange), var(--accent-orange)); }
.game-icon-small.genshin { background: linear-gradient(135deg, var(--accent-orange), #ffb347); }
.game-icon-small.starrail { background: linear-gradient(135deg, var(--accent-orange), #ffcc80); }
.game-icon-small.zzz { background: linear-gradient(135deg, var(--accent-orange), #ff9800); }
.game-icon-small.punishing { background: linear-gradient(135deg, var(--accent-cyan), #4dd0e1); }
.game-icon-small.wutheringwaves { background: linear-gradient(135deg, var(--accent-cyan), #00bcd4); }
.game-icon-small.arknights { background: linear-gradient(135deg, var(--accent-green), #69f0ae); }
.game-icon-small.endfield { background: linear-gradient(135deg, var(--accent-green), #00c853); }

.game-path-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.game-title-line {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.game-title-line .game-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.game-path.invalid { color: var(--accent-red); }

.args-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}

.advanced-options {
  margin-top: 4px;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  padding-top: 6px;
  border-top-color: var(--border-subtle);
}

.advanced-options summary {
  width: fit-content;
  color: var(--text-tertiary);
  cursor: pointer;
  font-size: 11px;
  list-style-position: inside;
  user-select: none;
}

.advanced-options summary:hover {
  color: var(--text-secondary);
}

.advanced-options[open] summary {
  margin-bottom: 8px;
  color: var(--accent-cyan);
}

.preset-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.preset-select,
.preset-input,
.preset-save,
.preset-rename,
.preset-delete {
  min-height: 28px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  font-size: 11px;
}

.preset-select,
.preset-input {
  min-width: 0;
  padding: 4px 8px;
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-secondary);
}

.preset-select {
  flex: 0 1 140px;
}

.preset-input {
  flex: 1 1 120px;
}

.preset-save {
  padding: 4px 10px;
  background: rgba(122, 215, 229, 0.1);
  color: var(--accent-cyan);
  cursor: pointer;
  border-color: rgba(122, 215, 229, 0.22);
}

.preset-rename {
  padding: 4px 10px;
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-secondary);
  cursor: pointer;
}

.preset-rename:hover {
  background: rgba(255, 255, 255, 0.12);
  color: var(--text-primary);
}

.preset-delete {
  width: 28px;
  padding: 0;
  background: rgba(255, 107, 120, 0.1);
  color: var(--accent-red);
  cursor: pointer;
  font-size: 16px;
  border-color: rgba(255, 107, 120, 0.22);
}

.args-label {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
}

.args-input {
  flex: 1;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 12px;
  color: #e0e4ea;
  outline: none;
  transition: border-color 0.2s ease;
  min-width: 0;
}

.args-input:focus {
  border-color: rgba(122, 215, 229, 0.4);
}

.args-input::placeholder {
  color: var(--text-muted, #5a6473);
}

.options-row {
  display: flex;
  gap: 6px;
  margin-top: 4px;
  flex-wrap: wrap;
}

.option-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: var(--radius-sm);
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.035);
  cursor: pointer;
  transition: all 0.2s ease;
  user-select: none;
  border-color: var(--border-subtle);
}

.option-toggle input {
  display: none;
}

.option-toggle .toggle-label {
  font-size: 12px;
  color: #8892a0;
  transition: color 0.2s ease;
}

.option-toggle .toggle-desc {
  font-size: 10px;
  color: #5a6473;
  font-family: 'Consolas', 'Courier New', monospace;
}

.option-toggle.active {
  border-color: rgba(214, 255, 75, 0.3);
  background: var(--accent-green-dim);
}

.option-toggle.active .toggle-label {
  color: var(--accent-green);
}

.option-toggle.active .toggle-desc {
  color: rgba(214, 255, 75, 0.6);
}

.option-toggle:hover {
  border-color: var(--border-strong);
  background: rgba(255, 255, 255, 0.06);
}

.game-name {
  font-size: var(--text-body, 14px);
  font-weight: 500;
  color: var(--text-primary);
}

.game-path {
  font-size: 12px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: none;
}

.game-path.custom {
  color: var(--accent-cyan);
}

.game-path.detected {
  color: var(--accent-green);
}

.game-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
  margin-top: 4px;
}

.browse-btn,
.clear-btn {
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 500;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.browse-btn {
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-secondary);
  border-color: var(--border-subtle);
}

.browse-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: var(--text-primary);
}

.clear-btn {
  background: rgba(255, 77, 77, 0.1);
  border-color: rgba(255, 77, 77, 0.2);
  color: var(--accent-red);
}

.clear-btn:hover {
  background: rgba(255, 77, 77, 0.2);
  color: #ff4444;
}

.maintenance-btn {
  border-radius: 999px;
}

.preset-select,
.preset-input,
.args-input {
  border-color: var(--border-subtle);
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-secondary);
}

.preset-select:focus,
.preset-input:focus,
.args-input:focus {
  border-color: rgba(122, 215, 229, 0.55);
  box-shadow: 0 0 0 2px rgba(122, 215, 229, 0.1);
  outline: none;
}

.preset-save:hover {
  background: rgba(122, 215, 229, 0.18);
}

.browse-btn,
.clear-btn {
  border-radius: var(--radius-sm);
}

.clear-btn {
  border-color: rgba(255, 107, 120, 0.22);
  background: rgba(255, 107, 120, 0.08);
  color: var(--accent-red);
}

.clear-btn:hover {
  border-color: rgba(255, 107, 120, 0.42);
  background: rgba(255, 107, 120, 0.15);
  color: #ff9aa3;
}

@media (max-width: 640px) {
  .game-row {
    flex-wrap: wrap;
    padding: 11px;
    gap: 10px;
  }
  .game-path-info {
    flex-basis: calc(100% - 56px);
  }
  .game-actions {
    width: 100%;
    margin-left: 50px;
  }
  .browse-btn,
  .clear-btn {
    flex: 1;
  }
}
</style>
