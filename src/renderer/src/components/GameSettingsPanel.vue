<template>
  <transition name="game-settings">
    <div v-if="show" class="game-settings-overlay" @click.self="close">
      <section class="game-settings-panel" role="dialog" aria-modal="true" aria-labelledby="game-settings-title">
        <header class="game-settings-header">
          <div>
            <span class="settings-kicker">GAME CONFIGURATION</span>
            <h1 id="game-settings-title">&#x6E38;&#x620F;&#x8BBE;&#x7F6E;</h1>
          </div>
          <button class="close-button" aria-label="&#x5173;&#x95ED;" @click="close">&times;</button>
        </header>
        <aside class="game-settings-nav" aria-label="&#x6E38;&#x620F;&#x8BBE;&#x7F6E;&#x5206;&#x7C7B;">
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
              <div class="identity-copy"><span class="section-label">&#x5F53;&#x524D;&#x6E38;&#x620F;</span><h2>{{ game?.name }}</h2><p>{{ game?.company }} / {{ game?.server || '&#x672A;&#x8BBE;&#x7F6E;' }}</p></div>
              <button class="outline-button locate-button" @click="locate">&#x5B9A;&#x4F4D;&#x6E38;&#x620F;</button>
            </div>
            <div class="path-card"><span class="section-label">&#x6E38;&#x620F;&#x8DEF;&#x5F84;</span><strong>{{ gamePath || '&#x672A;&#x627E;&#x5230;&#x6E38;&#x620F;&#x8DEF;&#x5F84;' }}</strong></div>
            <div class="setting-list">
              <label class="setting-row"><span><strong>&#x663E;&#x793A;&#x6E38;&#x620F;&#x516C;&#x544A;</strong><small>&#x542F;&#x52A8;&#x6E38;&#x620F;&#x540E;&#x663E;&#x793A;&#x6D3B;&#x52A8;&#x4E0E;&#x516C;&#x544A;</small></span><input v-model="showAnnouncements" type="checkbox" class="switch-input" /><i class="switch-ui"></i></label>
              <label class="setting-row"><span><strong>&#x7981;&#x7528;&#x901A;&#x77E5;&#x7684;&#x7EA2;&#x70B9;&#x63D0;&#x9192;</strong><small>&#x4EC5;&#x4FEE;&#x6539;&#x542F;&#x52A8;&#x5668;&#x5185;&#x7684;&#x63D0;&#x793A;&#x5C55;&#x793A;</small></span><input v-model="disableNotificationBadge" type="checkbox" class="switch-input" /><i class="switch-ui"></i></label>
              <label class="setting-row"><span><strong>&#x4F7F;&#x7528; CMD &#x542F;&#x52A8;&#x6E38;&#x620F;</strong><small>&#x9002;&#x7528;&#x4E8E;&#x9700;&#x8981;&#x7279;&#x6B8A;&#x542F;&#x52A8;&#x73AF;&#x5883;&#x7684;&#x6E38;&#x620F;</small></span><input v-model="useCmdLaunch" type="checkbox" class="switch-input" /><i class="switch-ui"></i></label>
            </div>
          </section>
          <section v-else-if="page === 'launch'" class="settings-section">
            <div class="section-heading"><span class="section-label">LAUNCH PARAMETERS</span><h2>&#x542F;&#x52A8;&#x53C2;&#x6570;</h2></div>
            <label class="field-label">&#x547D;&#x4EE4;&#x884C;&#x53C2;&#x6570;<input v-model="launchArgs" class="text-input" placeholder="&#x4F8B;&#x5982;&#xFF1A; -window-mode exclusive" /></label>
            <p class="field-hint">&#x53C2;&#x6570;&#x4F1A;&#x4E0E;&#x6E38;&#x620F;&#x53EF;&#x6267;&#x884C;&#x6587;&#x4EF6;&#x4E00;&#x8D77;&#x542F;&#x52A8;&#x3002;</p>
            <label class="field-label">&#x542F;&#x52A8;&#x540E;<select v-model="postLaunchAction" class="text-input"><option value="none">&#x4EC0;&#x4E48;&#x90FD;&#x4E0D;&#x505A;</option><option value="minimize">&#x6700;&#x5C0F;&#x5316;&#x542F;&#x52A8;&#x5668;</option><option value="hide">&#x9690;&#x85CF;&#x542F;&#x52A8;&#x5668;</option></select></label>
            <div class="option-grid"><label class="setting-row compact"><span><strong>&#x5F39;&#x7A97;&#x6A21;&#x5F0F;</strong><small>&#x4EE5;&#x5F39;&#x7A97;&#x65B9;&#x5F0F;&#x542F;&#x52A8;</small></span><input v-model="popupWindow" type="checkbox" class="switch-input" /><i class="switch-ui"></i></label><label class="setting-row compact"><span><strong>DirectX 12</strong><small>&#x4F7F;&#x7528; D3D12 &#x6E32;&#x67D3;&#x6A21;&#x5F0F;</small></span><input v-model="useD3d12" type="checkbox" class="switch-input" /><i class="switch-ui"></i></label></div>
          </section>
          <section v-else-if="page === 'background'" class="settings-section">
            <div class="section-heading"><span class="section-label">VISUAL PROFILE</span><h2>&#x81EA;&#x5B9A;&#x4E49;&#x80CC;&#x666F;</h2></div>
            <label class="setting-row"><span><strong>&#x542F;&#x7528;&#x81EA;&#x5B9A;&#x4E49;&#x80CC;&#x666F;</strong><small>&#x5728;&#x6E38;&#x620F;&#x8BE6;&#x60C5;&#x9875;&#x4F7F;&#x7528;&#x4F60;&#x9009;&#x62E9;&#x7684;&#x80CC;&#x666F;</small></span><input v-model="customBackgroundEnabled" type="checkbox" class="switch-input" @change="emitBackground" /><i class="switch-ui"></i></label>
            <p class="field-hint">&#x5EFA;&#x8BAE;&#x4F7F;&#x7528;&#x4E0E;&#x5E94;&#x7528;&#x7A97;&#x53E3;&#x6BD4;&#x4F8B;&#x63A5;&#x8FD1;&#x7684;&#x56FE;&#x7247;&#xFF0C;&#x4EE5;&#x51CF;&#x5C11;&#x88C1;&#x5207;&#x3002;</p>
            <div class="background-actions"><button class="outline-button" :disabled="!customBackgroundEnabled" @click="chooseBackground">&#x9009;&#x62E9;&#x56FE;&#x7247;</button><span class="selected-path">{{ customBackgroundPath || '&#x672A;&#x9009;&#x62E9;&#x6587;&#x4EF6;' }}</span></div>
            <div class="background-preview" :style="previewStyle"><span v-if="!customBackgroundUrl">&#x9884;&#x89C8;&#x533A;&#x57DF;</span></div>
            <label class="range-field"><span>&#x80CC;&#x666F;&#x97F3;&#x91CF; <b>{{ backgroundVolume }}%</b></span><input v-model.number="backgroundVolume" type="range" min="0" max="100" step="1" /></label>
          </section>
          <section v-else class="settings-section">
            <div class="section-heading"><span class="section-label">PACKAGE CHANNEL</span><h2>&#x6E38;&#x620F;&#x5305;&#x4F53;</h2></div>
            <div class="version-tabs"><button class="version-tab active">&#x6700;&#x65B0;&#x7248;&#x672C; <b>{{ versionText }}</b></button><button class="version-tab" disabled>&#x9884;&#x4E0B;&#x8F7D;</button></div>
            <label class="field-label">&#x4E0B;&#x8F7D;&#x65B9;&#x5F0F;<select v-model="packageType" class="text-input"><option value="full">&#x5B8C;&#x6574;&#x5305;</option><option value="repair">&#x4FEE;&#x590D;&#x5305;</option></select></label>
            <div class="package-note"><span class="status-dot"></span><span>&#x4F1A;&#x6839;&#x636E;&#x5F53;&#x524D;&#x670D;&#x52A1;&#x5668;&#x4E0E;&#x672C;&#x5730;&#x7248;&#x672C;&#x9009;&#x62E9;&#x5408;&#x9002;&#x7684;&#x6E38;&#x620F;&#x5305;&#x3002;</span></div>
          </section>
        </main>
      </section>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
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
  { id: 'basic' as const, index: '01', label: '\u57fa\u672c\u4fe1\u606f' },
  { id: 'launch' as const, index: '02', label: '\u542F\u52A8\u53C2\u6570' },
  { id: 'background' as const, index: '03', label: '\u81EA\u5B9A\u4E49\u80CC\u666F' },
  { id: 'package' as const, index: '04', label: '\u6E38\u620F\u5305\u4F53' }
]
const gameId = computed(() => props.game?.id || '')
const asset = computed(() => gameId.value ? store.gameAssets[gameId.value] : null)
const gamePath = computed(() => gameId.value ? (store.customPaths[gameId.value] || store.gamePaths[gameId.value]) : null)
const versionText = computed(() => gameId.value ? (store.gameVersions[gameId.value] || '\u672A\u77E5') : '\u672A\u77E5')
const launchArgs = computed({ get: () => gameId.value ? (store.launchArgs[gameId.value] || '') : '', set: value => { if (gameId.value) { store.launchArgs[gameId.value] = value; void store.saveSettings() } } })
const popupWindow = computed({ get: () => gameId.value ? !!store.launchOptions[gameId.value]?.popupWindow : false, set: value => updateLaunchOption('popupWindow', value) })
const useD3d12 = computed({ get: () => gameId.value ? !!store.launchOptions[gameId.value]?.useD3d12 : false, set: value => updateLaunchOption('useD3d12', value) })
const previewStyle = computed(() => customBackgroundUrl.value ? { backgroundImage: `url("${customBackgroundUrl.value}")` } : { background: asset.value?.background || 'linear-gradient(135deg, #273b40, #111817)' })
watch(() => [props.show, props.game?.id], () => { if (!props.show) return; page.value = 'basic'; customBackgroundEnabled.value = false; customBackgroundPath.value = ''; customBackgroundUrl.value = null }, { immediate: true })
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
.field-label { display: grid; gap: 8px; margin-bottom: 18px; color: var(--text-secondary); font-size: 13px; }.text-input { width: 100%; min-height: 46px; padding: 0 14px; border: 1px solid rgba(226,233,221,.14); border-radius: 8px; outline: none; background: rgba(255,255,255,.06); color: var(--text-primary); }.text-input:focus { border-color: var(--border-focus); }.field-hint { margin: -8px 0 22px; color: var(--text-tertiary); font-size: 12px; }.option-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 18px; }.setting-row.compact { align-items: flex-start; min-height: 82px; padding: 16px; border: 1px solid rgba(226,233,221,.1); border-radius: 8px; background: rgba(255,255,255,.035); }
.background-actions { display: flex; align-items: center; gap: 12px; margin: 18px 0; }.selected-path { overflow: hidden; color: var(--text-tertiary); font: 11px Consolas, monospace; text-overflow: ellipsis; white-space: nowrap; }.background-preview { display: grid; place-items: center; min-height: 190px; margin-top: 16px; border: 1px dashed rgba(226,233,221,.38); border-radius: 10px; background-size: cover; background-position: center; color: var(--text-tertiary); }.range-field { display: flex; justify-content: space-between; gap: 16px; margin-top: 18px; color: var(--text-secondary); font-size: 13px; }.range-field input { width: 58%; accent-color: var(--accent-green); }
.version-tabs { display: flex; gap: 24px; margin-bottom: 16px; border-bottom: 1px solid rgba(226,233,221,.1); }.version-tab { padding: 0 0 10px; border: 0; border-bottom: 3px solid transparent; background: none; color: var(--text-tertiary); font-size: 16px; cursor: pointer; }.version-tab.active { border-bottom-color: var(--accent-green); color: var(--text-primary); }.version-tab:disabled { cursor: not-allowed; }.package-note { display: flex; gap: 10px; align-items: flex-start; margin-top: 18px; padding: 14px; border: 1px solid rgba(143,183,166,.2); border-radius: 8px; color: var(--text-tertiary); font-size: 12px; }.status-dot { width: 8px; height: 8px; margin-top: 4px; flex: 0 0 auto; border-radius: 50%; background: var(--accent-green); box-shadow: 0 0 10px rgba(216,194,122,.45); }
@media (max-width: 720px) { .game-settings-overlay { padding: 10px; }.game-settings-panel { grid-template-columns: 1fr; grid-template-rows: auto auto minmax(0,1fr); height: min(820px, 94vh); }.game-settings-nav { grid-row: 2; display: flex; gap: 4px; overflow-x: auto; padding: 8px; border-right: 0; border-bottom: 1px solid rgba(226,233,221,.1); }.nav-item { width: auto; flex: 0 0 auto; min-height: 40px; margin: 0; }.game-settings-content { grid-row: 3; padding: 22px 18px; }.option-grid { grid-template-columns: 1fr; }.game-identity { align-items: flex-start; flex-wrap: wrap; }.locate-button { margin-left: 76px; } }
</style>
