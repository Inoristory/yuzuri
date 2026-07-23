<template>
  <transition name="game-settings">
    <div v-if="show" class="game-settings-overlay" @click.self="close">
      <section class="game-settings-panel" role="dialog" aria-modal="true" aria-labelledby="game-settings-title">
        <header class="game-settings-header">
          <div>
            <span class="settings-kicker">GAME CONFIGURATION</span>
            <h1 id="game-settings-title">游戏设置</h1>
          </div>
          <button class="close-button" aria-label="关闭" @click="close">&times;</button>
        </header>
        <aside class="game-settings-nav" aria-label="游戏设置分类">
          <button v-for="item in navItems" :key="item.id" class="nav-item" :class="{ active: page === item.id }" @click="page = item.id">
            <span class="nav-index">{{ item.index }}</span><span>{{ item.label }}</span>
          </button>
        </aside>
        <main class="game-settings-content">
          <section v-if="page === 'basic'" class="settings-section">
            <div class="game-identity">
              <div class="game-avatar" :style="{ background: asset?.background || 'linear-gradient(135deg, #334b55, #172022)' }">
                <img v-if="asset?.iconUrl" :src="asset.iconUrl" :alt="game?.name || ''" /><span v-else>{{ game?.name?.charAt(0) }}</span>
              </div>
              <div class="identity-copy"><span class="section-label">当前游戏</span><h2>{{ game?.name }}</h2><p>{{ game?.company }} / {{ game?.server || '未设置' }}</p></div>
              <button class="outline-button locate-button" @click="locate">定位游戏</button>
            </div>
            <div class="path-card"><span class="section-label">游戏路径</span><strong>{{ gamePath || '未找到游戏路径' }}</strong></div>
            <div class="setting-list">
              <label class="setting-row"><span><strong>显示游戏公告</strong><small>启动游戏后显示活动与公告</small></span><input v-model="showAnnouncements" type="checkbox" class="switch-input" /><i class="switch-ui"></i></label>
              <label class="setting-row"><span><strong>禁用通知的红点提醒</strong><small>仅修改启动器内的提示展示</small></span><input v-model="disableNotificationBadge" type="checkbox" class="switch-input" /><i class="switch-ui"></i></label>
              <label class="setting-row"><span><strong>使用 CMD 启动游戏</strong><small>适用于需要特殊启动环境的游戏</small></span><input v-model="useCmdLaunch" type="checkbox" class="switch-input" /><i class="switch-ui"></i></label>
            </div>
          </section>
          <section v-else-if="page === 'launch'" class="settings-section">
            <div class="section-heading"><span class="section-label">LAUNCH PARAMETERS</span><h2>启动参数</h2></div>
            <label class="field-label">命令行参数<input v-model="launchArgs" class="text-input" placeholder="例如： -window-mode exclusive" /></label>
            <p class="field-hint">参数会与游戏可执行文件一起启动。</p>
            <label class="field-label">启动后<select v-model="postLaunchAction" class="text-input"><option value="none">什么都不做</option><option value="minimize">最小化启动器</option><option value="hide">隐藏启动器</option></select></label>
            <div class="option-grid"><label class="setting-row compact"><span><strong>弹窗模式</strong><small>以弹窗方式启动</small></span><input v-model="popupWindow" type="checkbox" class="switch-input" /><i class="switch-ui"></i></label><label class="setting-row compact"><span><strong>DirectX 12</strong><small>使用 D3D12 渲染模式</small></span><input v-model="useD3d12" type="checkbox" class="switch-input" /><i class="switch-ui"></i></label></div>
          </section>
          <section v-else-if="page === 'background'" class="settings-section">
            <div class="section-heading"><span class="section-label">VISUAL PROFILE</span><h2>自定义背景</h2></div>
            <label class="setting-row"><span><strong>启用自定义背景</strong><small>在游戏详情页使用你选择的背景</small></span><input v-model="customBackgroundEnabled" type="checkbox" class="switch-input" @change="emitBackground" /><i class="switch-ui"></i></label>
            <p class="field-hint">建议使用与应用窗口比例接近的图片，以减少裁切。</p>
            <div class="background-actions"><button class="outline-button" :disabled="!customBackgroundEnabled" @click="chooseBackground">选择图片</button><span class="selected-path">{{ customBackgroundPath || '未选择文件' }}</span></div>
            <div class="background-preview" :style="previewStyle"><span v-if="!customBackgroundUrl">预览区域</span></div>
            <label class="range-field"><span>背景音量 <b>{{ backgroundVolume }}%</b></span><input v-model.number="backgroundVolume" type="range" min="0" max="100" step="1" /></label>
          </section>

          <section v-else class="settings-section">
            <div class="section-heading"><span class="section-label">PACKAGE CHANNEL</span><h2>游戏包体</h2></div>
            <div class="version-tabs"><button class="version-tab active">最新版本 <b>{{ versionText }}</b></button><button class="version-tab" disabled>预下载</button></div>
            <label class="field-label">下载方式<select v-model="packageType" class="text-input"><option value="full">完整包</option><option value="repair">修复包</option></select></label>
            <div class="package-note"><span class="status-dot"></span><span>会根据当前服务器与本地版本选择合适的游戏包。</span></div>
          </section>
        </main>
      </section>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useGameStore } from '../stores/game'
import type { GameInfo } from '../types/game'
const props = defineProps<{ show: boolean; game: GameInfo | null }>()
const emit = defineEmits<{ close: []; locate: []; 'background-change': [url: string | null] }>()
const store = useGameStore()
const page = ref<'basic' | 'launch' | 'background' | 'package'>('basic')
const showAnnouncements = ref(true)
const disableNotificationBadge = ref(false)
const useCmdLaunch = ref(false)
const postLaunchAction = ref('none')
const customBackgroundEnabled = ref(false)
const customBackgroundPath = ref('')
const customBackgroundUrl = ref<string | null>(null)
const backgroundVolume = ref(60)
const packageType = ref('full')
const navItems = [
  { id: 'basic' as const, index: '01', label: '基本信息' },
  { id: 'launch' as const, index: '02', label: '启动参数' },
  { id: 'background' as const, index: '03', label: '自定义背景' },
  { id: 'package' as const, index: '05', label: '游戏包体' }
]
const gameId = computed(() => props.game?.id || '')
const asset = computed(() => gameId.value ? store.gameAssets[gameId.value] : null)
const gamePath = computed(() => gameId.value ? (store.customPaths[gameId.value] || store.gamePaths[gameId.value]) : null)
const versionText = computed(() => gameId.value ? (store.gameVersions[gameId.value] || '未知') : '未知')
const launchArgs = computed({ get: () => gameId.value ? (store.launchArgs[gameId.value] || '') : '', set: value => { if (gameId.value) { store.launchArgs[gameId.value] = value; void store.saveSettings() } } })
const popupWindow = computed({ get: () => gameId.value ? !!store.launchOptions[gameId.value]?.popupWindow : false, set: value => updateLaunchOption('popupWindow', value) })
const useD3d12 = computed({ get: () => gameId.value ? !!store.launchOptions[gameId.value]?.useD3d12 : false, set: value => updateLaunchOption('useD3d12', value) })
const previewStyle = computed(() => customBackgroundUrl.value ? { backgroundImage: `url("${customBackgroundUrl.value}")` } : { background: asset.value?.background || 'linear-gradient(135deg, #273b40, #111817)' })
function updateLaunchOption(key: 'popupWindow' | 'useD3d12', value: boolean) { if (!gameId.value) return; store.launchOptions[gameId.value] = { ...(store.launchOptions[gameId.value] || { popupWindow: false, useD3d12: false }), [key]: value }; void store.saveSettings() }
async function chooseBackground() { const filePath = await window.api.openMediaDialog(); if (!filePath) return; customBackgroundPath.value = filePath; customBackgroundUrl.value = await window.api.getMediaUrl(filePath); customBackgroundEnabled.value = true; emitBackground() }
function emitBackground() { emit('background-change', customBackgroundEnabled.value ? customBackgroundUrl.value : null) }
function locate() { emit('locate') }
function close() { emit('close') }
</script>

<style scoped>
.game-settings-overlay { position: fixed; inset: 0; z-index: 2000; display: grid; place-items: center; padding: 24px; background: rgba(8, 12, 14, 0.68); backdrop-filter: blur(8px); }
.game-settings-panel { position: relative; display: grid; grid-template-columns: 250px minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); width: min(1080px, 94vw); height: min(720px, 90vh); overflow: hidden; border: 1px solid rgba(216, 194, 122, 0.28); border-radius: 12px; background: linear-gradient(135deg, rgba(31, 44, 48, 0.98), rgba(18, 25, 26, 0.98)); box-shadow: 0 32px 90px rgba(0,0,0,.52); color: var(--text-primary); }
.game-settings-header { grid-column: 1 / -1; display: flex; align-items: flex-start; justify-content: space-between; padding: 28px 30px 18px; border-bottom: 1px solid rgba(226,233,221,.1); }
.settings-kicker, .section-label { display: block; color: var(--accent-orange); font: 10px Consolas, monospace; letter-spacing: 1.8px; }
.game-settings-header h1 { margin-top: 5px; font-family: Bahnschrift, 'Microsoft YaHei UI', sans-serif; font-size: 28px; letter-spacing: .04em; }
.close-button { width: 34px; height: 34px; border: 0; background: transparent; color: var(--text-secondary); font-size: 28px; cursor: pointer; }
.game-settings-nav { grid-row: 2; padding: 18px 14px; border-right: 1px solid rgba(226,233,221,.1); background: rgba(11, 16, 17, .36); }
.nav-item { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; padding: 0 14px; margin-bottom: 6px; border: 0; border-left: 3px solid transparent; background: transparent; color: var(--text-secondary); text-align: left; font-size: 15px; cursor: pointer; }
.nav-item:hover, .nav-item.active { border-left-color: var(--accent-green); background: rgba(216,194,122,.13); color: var(--text-primary); }
.nav-index { width: 24px; color: var(--accent-orange); font: 11px Consolas, monospace; }
.game-settings-content { grid-row: 2; min-width: 0; overflow: auto; padding: 28px 34px 34px; }
.settings-section { max-width: 760px; }
.section-heading { margin-bottom: 22px; }
.section-heading h2 { margin-top: 6px; font-size: 24px; }
.game-identity { display: flex; align-items: center; gap: 16px; padding-bottom: 22px; border-bottom: 1px solid rgba(226,233,221,.1); }
.game-avatar { width: 60px; height: 60px; display: grid; place-items: center; overflow: hidden; border: 1px solid rgba(216,194,122,.42); border-radius: 10px; font-size: 24px; font-weight: 800; }
.game-avatar img { width: 100%; height: 100%; object-fit: cover; }
.identity-copy { min-width: 0; flex: 1; }.identity-copy h2 { margin: 3px 0; font-size: 20px; }.identity-copy p { color: var(--text-tertiary); font-size: 12px; }
.outline-button { min-height: 40px; padding: 0 14px; border: 1px solid rgba(216,194,122,.45); border-radius: 8px; background: rgba(216,194,122,.1); color: var(--accent-green-strong); cursor: pointer; font-weight: 700; }
.outline-button:hover:not(:disabled) { background: rgba(216,194,122,.18); }.outline-button:disabled { opacity: .45; cursor: not-allowed; }
.path-card { display: grid; gap: 7px; padding: 16px 0; border-bottom: 1px solid rgba(226,233,221,.1); }.path-card strong { overflow: hidden; color: var(--text-secondary); font: 12px Consolas, monospace; text-overflow: ellipsis; white-space: nowrap; }
.setting-list { display: grid; gap: 2px; margin-top: 12px; }.setting-row { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 18px; min-height: 64px; padding: 12px 0; border-bottom: 1px solid rgba(226,233,221,.08); cursor: pointer; }.setting-row strong { display: block; font-size: 14px; }.setting-row small { display: block; margin-top: 4px; color: var(--text-tertiary); font-size: 11px; }.switch-input { position: absolute; opacity: 0; pointer-events: none; }.switch-ui { position: relative; display: block; width: 50px; height: 28px; flex: 0 0 auto; border: 1px solid rgba(226,233,221,.38); border-radius: 999px; background: rgba(255,255,255,.05); }.switch-ui::after { content: ''; position: absolute; top: 4px; left: 4px; width: 18px; height: 18px; border-radius: 50%; background: #e4e5da; transition: transform .2s ease, background .2s ease; }.switch-input:checked + .switch-ui { border-color: var(--accent-cyan); background: rgba(143,183,166,.4); }.switch-input:checked + .switch-ui::after { transform: translateX(22px); background: var(--accent-green-strong); }
.switch-ui.sm { width: 36px; height: 22px; }.switch-ui.sm::after { top: 3px; left: 3px; width: 14px; height: 14px; }.switch-input:checked + .switch-ui.sm::after { transform: translateX(14px); }
.field-label { display: grid; gap: 8px; margin-bottom: 18px; color: var(--text-secondary); font-size: 13px; }.text-input { width: 100%; min-height: 46px; padding: 0 14px; border: 1px solid rgba(226,233,221,.14); border-radius: 8px; outline: none; background: rgba(255,255,255,.06); color: var(--text-primary); }
.text-input:focus { border-color: var(--border-focus); box-shadow: 0 0 0 2px rgba(216,194,122,.15); }
select.text-input { padding: 0 34px 0 14px; appearance: none; -webkit-appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23d8c27a' stroke-width='1.8' fill='none' stroke-linecap='round'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 14px center; background-size: 12px; cursor: pointer; }
select.text-input option { background: #1c2b2e; color: #e4e5da; }
select.text-input::-ms-expand { display: none; }.field-hint { margin: -8px 0 22px; color: var(--text-tertiary); font-size: 12px; }.option-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 18px; }.setting-row.compact { align-items: flex-start; min-height: 82px; padding: 16px; border: 1px solid rgba(226,233,221,.1); border-radius: 8px; background: rgba(255,255,255,.035); }
.background-actions { display: flex; align-items: center; gap: 12px; margin: 18px 0; }.selected-path { overflow: hidden; color: var(--text-tertiary); font: 11px Consolas, monospace; text-overflow: ellipsis; white-space: nowrap; }.background-preview { display: grid; place-items: center; min-height: 190px; margin-top: 16px; border: 1px dashed rgba(226,233,221,.38); border-radius: 10px; background-size: cover; background-position: center; color: var(--text-tertiary); }.range-field { display: flex; justify-content: space-between; gap: 16px; margin-top: 18px; color: var(--text-secondary); font-size: 13px; }.range-field input[type=range] { width: 58%; accent-color: var(--accent-green); }
.version-tabs { display: flex; gap: 24px; margin-bottom: 16px; border-bottom: 1px solid rgba(226,233,221,.1); }.version-tab { padding: 0 0 10px; border: 0; border-bottom: 3px solid transparent; background: none; color: var(--text-tertiary); font-size: 16px; cursor: pointer; }.version-tab.active { border-bottom-color: var(--accent-green); color: var(--text-primary); }.version-tab:disabled { cursor: not-allowed; }.package-note { display: flex; gap: 10px; align-items: flex-start; margin-top: 18px; padding: 14px; border: 1px solid rgba(143,183,166,.2); border-radius: 8px; color: var(--text-tertiary); font-size: 12px; }.status-dot { width: 8px; height: 8px; margin-top: 4px; flex: 0 0 auto; border-radius: 50%; background: var(--accent-green); box-shadow: 0 0 10px rgba(216,194,122,.45); }



@media (max-width: 720px) {
  .game-settings-overlay { padding: 10px; }
  .game-settings-panel { grid-template-columns: 1fr; grid-template-rows: auto auto minmax(0,1fr); height: min(820px, 94vh); }
  .game-settings-nav { grid-row: 2; display: flex; gap: 4px; overflow-x: auto; padding: 8px; border-right: 0; border-bottom: 1px solid rgba(226,233,221,.1); }
  .nav-item { width: auto; flex: 0 0 auto; min-height: 40px; margin: 0; }
  .game-settings-content { grid-row: 3; padding: 22px 18px; }
  .option-grid { grid-template-columns: 1fr; }
  .game-identity { align-items: flex-start; flex-wrap: wrap; }
  .locate-button { margin-left: 76px; }
}
</style>
