<template>
  <div ref="settingsRef" class="settings-overlay" role="dialog" aria-modal="true" aria-labelledby="settings-title" @click.self="store.showSettings = false">
    <div class="settings-panel">
      <div class="settings-header">
        <h1 id="settings-title">&#x5E94;&#x7528;&#x8BBE;&#x7F6E;</h1>
        <p>{{ activeSectionDescription }}</p>
        <span v-if="saveIndicator" class="save-indicator">{{ saveIndicator }}</span>
        <button class="close-btn" aria-label="&#x5173;&#x95ED;" @click="store.showSettings = false">
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </button>
      </div>

      <nav class="settings-nav" aria-label="&#x8BBE;&#x7F6E;&#x5206;&#x7C7B;">
        <button
          v-for="item in sectionItems"
          :key="item.id"
          class="settings-nav-item"
          :class="{ active: activeSection === item.id }"
          :aria-current="activeSection === item.id ? 'page' : undefined"
          @click="activeSection = item.id"
        >
          <span class="settings-nav-icon">{{ item.icon }}</span>
          <span>{{ item.label }}</span>
        </button>
      </nav>

      <div v-if="activeSection === 'games'" class="settings-summary" aria-label="&#x6E38;&#x620F;&#x72B6;&#x6001;&#x6982;&#x89C8;">
        <div class="summary-item"><strong>{{ installedCount }}</strong><span>&#x5DF2;&#x5B9A;&#x4F4D;</span></div>
        <div class="summary-item"><strong>{{ totalGameCount }}</strong><span>&#x5168;&#x90E8;&#x6E38;&#x620F;</span></div>
        <div class="summary-item" :class="{ warning: invalidCount > 0 }"><strong>{{ invalidCount }}</strong><span>&#x8DEF;&#x5F84;&#x9700;&#x5904;&#x7406;</span></div>
        <div class="summary-help">&#x5148;&#x5B9A;&#x4F4D;&#x6E38;&#x620F;&#xFF0C;&#x518D;&#x68C0;&#x67E5;&#x66F4;&#x65B0;&#xFF1B;&#x4FEE;&#x590D;&#x548C;&#x91CD;&#x88C5;&#x4F1A;&#x5728;&#x786E;&#x8BA4;&#x540E;&#x6267;&#x884C;&#x3002;</div>
      </div>

      <div class="settings-content">
        <SettingsGameSection v-if="activeSection === 'games' || activeSection === 'launch'" :section="activeSection" @saved="showSaveIndicator" />

        <section v-if="activeSection === 'general'" class="preferences-section">
          <div class="section-title-row">
            <div class="section-title">&#x5E94;&#x7528;&#x884C;&#x4E3A;</div>
            <button class="detect-refresh-btn" :disabled="store.isDetecting" @click="refreshGames">
              <span v-if="store.isDetecting" class="mini-spinner"></span>
              {{ store.isDetecting ? '检测中' : '重新检测游戏' }}
            </button>
          </div>
          <label class="preference-toggle">
            <input v-model="store.closeToTray" type="checkbox" @change="store.saveSettings()" />
            <span><strong>&#x5173;&#x95ED;&#x65F6;&#x6700;&#x5C0F;&#x5316;&#x5230;&#x6258;&#x76D8;</strong><small>&#x70B9;&#x51FB;&#x7A97;&#x53E3;&#x5173;&#x95ED;&#x6309;&#x94AE;&#x65F6;&#xFF0C;&#x4FDD;&#x6301;&#x5E94;&#x7528;&#x5728;&#x6258;&#x76D8;&#x8FD0;&#x884C;</small></span>
          </label>
          <label class="preference-toggle">
            <input v-model="store.hideAfterLaunch" type="checkbox" @change="store.saveSettings()" />
            <span><strong>&#x542F;&#x52A8;&#x6210;&#x529F;&#x540E;&#x9690;&#x85CF;&#x7A97;&#x53E3;</strong><small>&#x6E38;&#x620F;&#x786E;&#x8BA4;&#x542F;&#x52A8;&#x540E;&#x81EA;&#x52A8;&#x6536;&#x8D77;&#x7A97;&#x53E3;&#xFF0C;&#x53EF;&#x4ECE;&#x6258;&#x76D8;&#x91CD;&#x65B0;&#x6253;&#x5F00;</small></span>
          </label>
          <label class="preference-toggle">
            <input v-model="store.launchOnStartup" type="checkbox" @change="store.saveSettings()" />
            <span><strong>&#x5F00;&#x673A;&#x968F;&#x7CFB;&#x7EDF;&#x542F;&#x52A8;</strong><small>&#x9ED8;&#x8BA4;&#x5173;&#x95ED;&#xFF0C;&#x5F00;&#x542F;&#x540E;&#x4F1A;&#x6536;&#x8D77;&#x5E94;&#x7528;&#x7A97;&#x53E3;</small></span>
          </label>
        </section>

        <section v-if="activeSection === 'about'" class="app-page about-page">
          <div class="app-page-hero"><div class="app-logo">YZ</div><div><span class="section-label">YUZURI</span><h2>&#x4E8C;&#x6E38;&#x542F;&#x52A8;&#x5668;</h2><p>&#x6E38;&#x620F;&#x5BA2;&#x6237;&#x7AEF;&#x7EDF;&#x4E00;&#x7BA1;&#x7406;&#x5DE5;&#x5177;</p></div></div>
          <div class="about-meta"><span>&#x5F53;&#x524D;&#x7248;&#x672C;</span><strong>1.0.0</strong><span>&#x6784;&#x5EFA;&#x7248;&#x672C;</span><strong>2026.07</strong></div>
          <button class="settings-action-button" @click="refreshGames">&#x68C0;&#x67E5;&#x66F4;&#x65B0;</button>
          <h3>相关链接</h3><div class="link-list"><button @click="openUrl('https://github.com/Inoristory/yuzuri')">官方网站</button><button @click="openUrl('https://github.com/Inoristory/yuzuri')">GitHub</button><button @click="openUrl('https://github.com/Inoristory/yuzuri/issues')">问题反馈</button><button @click="openUrl('https://github.com/Inoristory/yuzuri')">使用文档</button></div>
          <h3>特别感谢</h3><div class="link-list thanks-list"><button @click="openUrl('https://github.com/HaiyuGame/Haiyu')"><strong>Haiyu</strong><span>鸣潮启动器</span></button><button @click="openUrl('https://github.com/Scighost/Starward')"><strong>Starward</strong><span>游戏启动器项目</span></button></div>
        </section>

        <section v-if="activeSection === 'downloads'" class="app-page">
          <div class="app-page-title"><span class="section-label">DOWNLOADS</span><h2>&#x4E0B;&#x8F7D;</h2></div>
          <label class="settings-field"><span>&#x9ED8;&#x8BA4;&#x5B89;&#x88C5;&#x8DEF;&#x5F84;</span><div class="field-inline"><button class="settings-action-button" @click="chooseDownloadPath">&#x5B9A;&#x4F4D;</button><span class="path-chip">{{ store.downloadPath || '未设置' }}</span></div></label>
          <label class="preference-toggle"><input v-model="store.autoVerifyDownloads" type="checkbox" @change="store.saveSettings()" /><span><strong>&#x4E0B;&#x8F7D;&#x540E;&#x81EA;&#x52A8;&#x6821;&#x9A8C;&#x6587;&#x4EF6;</strong><small>&#x786E;&#x4FDD;&#x4E0B;&#x8F7D;&#x5185;&#x5BB9;&#x5B8C整可用;</small></span></label>
          <label class="settings-field"><span>&#x901F;&#x5EA6;&#x9650;&#x5236;</span><div class="field-inline"><input v-model.number="store.downloadSpeedLimit" class="number-input" type="number" min="0" @change="store.saveSettings()" /><span>KB/s（0 表示不限速）</span></div></label>
        </section>

        <section v-if="activeSection === 'files'" class="app-page">
          <div class="app-page-title"><span class="section-label">DATA & LOGS</span><h2>&#x6587;&#x4EF6;&#x7BA1;&#x7406;</h2></div>
          <p class="page-description">&#x7BA1;&#x7406;&#x4E2A;&#x4EBA;&#x6570;&#x636E;&#x3001;&#x914D;&#x7F6E;&#x4E0E;&#x542F;&#x52A8;&#x5668;&#x65E5;&#x5FD7;&#x3002;</p>
          <div class="settings-button-stack"><button class="settings-action-button" @click="chooseDownloadPath">&#x91CD;&#x65B0;&#x9009;&#x62E9;&#x6570;&#x636E;&#x6587;&#x4EF6;&#x5939;</button></div>
          <h3>&#x65E5;&#x5FD7;</h3><button class="settings-action-button secondary" @click="openLogsFolder">&#x6253;&#x5F00;&#x65E5;&#x5FD7;&#x6587;&#x4EF6;&#x5939;</button>
        </section>

        <section v-if="activeSection === 'screenshots'" class="app-page">
          <div class="app-page-title"><span class="section-label">SCREEN CAPTURE</span><h2>&#x6E38;&#x620F;&#x622A;&#x56FE;</h2></div>
          <p class="page-description">&#x5185;&#x7F6E;&#x622A;&#x56FE;&#x529F;&#x80FD;&#x5C06;&#x56FE;&#x7247;&#x4FDD;&#x5B58;&#x5230;&#x6307;&#x5B9A;&#x6587;&#x4EF6;&#x5939;&#x3002;</p>
          <label class="settings-field"><span>&#x622A;&#x56FE;&#x6587;&#x4EF6;&#x5939;</span><div class="field-inline"><button class="settings-action-button" @click="chooseScreenshotPath">&#x4FEE;&#x6539;&#x6587;&#x4EF6;&#x5939;</button><span class="path-chip">{{ store.screenshotPath || '未设置' }}</span></div></label>
          <h3>&#x5176;&#x4ED6;&#x9009;&#x9879;</h3><div class="segmented-control"><button :class="{ active: store.screenshotFormat === 'png' }" @click="store.screenshotFormat = 'png'; store.saveSettings()">PNG</button><button :class="{ active: store.screenshotFormat === 'avif' }" @click="store.screenshotFormat = 'avif'; store.saveSettings()">AVIF</button><button :class="{ active: store.screenshotFormat === 'jpeg' }" @click="store.screenshotFormat = 'jpeg'; store.saveSettings()">JPEG XL</button></div>
          <label class="preference-toggle"><input v-model="store.autoScreenshot" type="checkbox" @change="store.saveSettings()" /><span><strong>&#x81EA;&#x52A8;&#x590D;&#x5236;&#x622A;&#x56FE;&#x6587;&#x4EF6;</strong><small>&#x5728;&#x622A;&#x56FE;&#x540E;&#x5C06;&#x6587;&#x4EF6;&#x540C;&#x6B65;&#x5230;&#x76F8;&#x5173;&#x76EE;&#x5F55;</small></span></label>
        </section>



        <SettingsHistorySection v-if="activeSection === 'history'" />
        <BackgroundSettingsPanel v-if="activeSection === 'backgrounds'" />
      </div>

      <div class="settings-footer">
        <button class="quit-btn" @click="quitApp">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M9 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V5C3 4.46957 3.21071 3.96086 3.58579 3.58579 3.96086 3.21043 4.46957 3 5 3H9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M16 17L21 12L16 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M21 12H9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          &#x9000;&#x51FA;&#x5E94;&#x7528;
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useGameStore } from '../stores/game'
import type { Company, GameInfo } from '../types/game'
import SettingsGameSection from './SettingsGameSection.vue'
import SettingsHistorySection from './SettingsHistorySection.vue'
import BackgroundSettingsPanel from './BackgroundSettingsPanel.vue'

const store = useGameStore()
const saveIndicator = ref('')
const settingsRef = ref<HTMLElement | null>(null)


type SettingsSection = 'games' | 'launch' | 'about' | 'general' | 'downloads' | 'files' | 'screenshots' | 'history' | 'backgrounds'
const activeSection = ref<SettingsSection>('games')
const sectionItems: Array<{ id: SettingsSection; label: string; icon: string }> = [
  { id: 'about', label: '\u5173\u4e8e', icon: '\u24d8' },
  { id: 'general', label: '\u5e38\u89c4', icon: '\u25c8' },
  { id: 'downloads', label: '\u4e0b\u8f7d', icon: '\u21d3' },
  { id: 'files', label: '\u6587\u4ef6\u7ba1\u7406', icon: '\u2261' },
  { id: 'screenshots', label: '\u6e38\u620f\u622a\u56fe', icon: '\u25a7' },
  { id: 'games', label: '\u6e38\u620f\u7ba1\u7406', icon: '\u2302' },
  { id: 'launch', label: '\u542f\u52a8\u9009\u9879', icon: '\u25b6' },
  { id: 'history', label: '\u6e38\u73a9\u8bb0\u5f55', icon: '\u25f7' },
  { id: 'backgrounds', label: '\u80cc\u666f', icon: '\u25d1' }
]
const activeSectionDescription = computed(() => ({
  about: '\u5173\u4e8e\u542f\u52a8\u5668\u4e0e\u5f00\u53d1\u4fe1\u606f',
  general: '\u5e94\u7528\u884c\u4e3a\u4e0e\u5173\u95ed\u7a97\u53e3\u9009\u9879',
  downloads: '\u9ed8\u8ba4\u5b89\u88c5\u8def\u5f84\u4e0e\u4e0b\u8f7d\u9009\u9879',
  files: '\u7ba1\u7406\u6570\u636e\u6587\u4ef6\u5939\u4e0e\u542f\u52a8\u5668\u65e5\u5fd7',
  screenshots: '\u6e38\u620f\u622a\u56fe\u8def\u5f84\u3001\u5feb\u6377\u952e\u4e0e\u56fe\u7247\u683c\u5f0f',
  games: '\u7ba1\u7406\u6e38\u620f\u8def\u5f84\u3001\u66f4\u65b0\u3001\u4fee\u590d\u4e0e\u91cd\u88c5',
  launch: '\u4e3a\u6bcf\u4e2a\u6e38\u620f\u914d\u7f6e\u542f\u52a8\u53c2\u6570\u4e0e\u9884\u8bbe',
  history: '\u67e5\u770b\u6700\u8fd1\u542f\u52a8\u8bb0\u5f55\u548c\u6e38\u620f\u65f6\u957f',
  backgrounds: '\u7ba1\u7406\u81ea\u5b9a\u4e49\u80cc\u666f\u6587\u4ef6'
}[activeSection.value]))
const allGames = computed(() => store.companies.flatMap((company: Company) => company.games))
const totalGameCount = computed(() => allGames.value.length)
const installedCount = computed(() => allGames.value.filter((game: GameInfo) => !!(store.customPaths[game.id] || store.gamePaths[game.id]) && !store.invalidPaths[game.id]).length)
const invalidCount = computed(() => allGames.value.filter((game: GameInfo) => !!store.invalidPaths[game.id]).length)

let removePathMigrationListener: (() => void) | null = null

function closeOnEscape(event: KeyboardEvent) {
  if (event.key === 'Escape') store.showSettings = false
}

function trapFocus(event: KeyboardEvent) {
  if (event.key !== 'Tab' || !settingsRef.value) return
  const focusable = settingsRef.value.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
  if (focusable.length === 0) return
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

onMounted(() => {
  window.addEventListener('keydown', closeOnEscape)
  window.addEventListener('keydown', trapFocus)
  removePathMigrationListener = window.api.onGamePathMigrated(() => { void store.refreshGames(); showSaveIndicator() })
})
onUnmounted(() => {
  window.removeEventListener('keydown', closeOnEscape)
  window.removeEventListener('keydown', trapFocus)
  removePathMigrationListener?.()
})

async function chooseDownloadPath() {
  const path = await window.api.openFolderDialog()
  if (path) {
    store.downloadPath = path
    await store.saveSettings()
  }
}

async function chooseScreenshotPath() {
  const path = await window.api.openFolderDialog()
  if (path) {
    store.screenshotPath = path
    await store.saveSettings()
  }
}

function quitApp() {
  window.api.closeForce()
}

function showSaveIndicator() {
  saveIndicator.value = '\u5df2\u4fdd\u5b58'
  setTimeout(() => { saveIndicator.value = '' }, 1500)
}

async function refreshGames() {
  await store.refreshGames()
}

function openUrl(url: string) {
  window.api.openExternal(url)
}

function openLogsFolder() {
  window.api.openLogsFolder()
}
</script>

<style scoped>
.settings-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1001;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: overlay-in 0.2s ease;
}
@keyframes overlay-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

.settings-panel {
  width: min(1180px, calc(100vw - 36px));
  height: min(900px, calc(100vh - 36px));
  max-height: none;
  display: grid;
  grid-template-columns: 228px minmax(0, 1fr);
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  align-content: stretch;
  background: var(--bg-secondary);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-lg);
  overflow: hidden;
  animation: panel-in 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: var(--shadow-panel);
}
@keyframes panel-in {
  from { opacity: 0; transform: scale(0.95) translateY(10px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

.settings-header {
  grid-column: 1 / -1; grid-row: 1;
  padding: 24px 30px 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  position: relative;
  border-bottom-color: var(--border-subtle);
  background: rgba(255, 255, 255, 0.02);
}
.settings-header h1 {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0 0 4px;
}
.settings-header p {
  font-size: 13px;
  color: var(--text-tertiary);
  margin: 0;
}
.settings-header::before {
  display: none;
}

.save-indicator {
  position: absolute;
  top: 14px;
  right: 68px;
  font-size: 11px;
  color: var(--accent-green);
  animation: fade-in-out 1.5s ease;
  pointer-events: none;
}
@keyframes fade-in-out {
  0% { opacity: 0; transform: translateY(-4px); }
  20% { opacity: 1; transform: translateY(0); }
  80% { opacity: 1; transform: translateY(0); }
  100% { opacity: 0; transform: translateY(-4px); }
}

.close-btn {
  position: absolute;
  top: 22px;
  right: 24px;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-sm);
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-tertiary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  border-color: var(--border-subtle);
}
.close-btn:hover {
  background: rgba(255, 107, 120, 0.12);
  color: var(--accent-red);
  border-color: rgba(255, 107, 120, 0.3);
}

.settings-nav {
  grid-column: 1;
  grid-row: 2 / 4;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
  padding: 16px 12px;
  overflow-x: hidden;
  overflow-y: auto;
  border-right: 1px solid rgba(216, 194, 122, 0.16);
  border-bottom: 0;
  background: rgba(0, 0, 0, 0.14);
}

.settings-nav-item {
  display: flex;
  justify-content: flex-start;
  width: 100%;
  min-height: 42px;
  padding: 9px 12px;
  margin: 0;
  font-size: 13px;
  border: 1px solid transparent;
  border-radius: 2px;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
  font-weight: 650;
  white-space: nowrap;
  transition: color var(--transition-fast), background var(--transition-fast), border-color var(--transition-fast);
}
.settings-nav-item:hover {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.05);
}
.settings-nav-item.active {
  border-color: rgba(214, 255, 75, 0.26);
  background: var(--accent-green-dim);
  color: var(--accent-green);
}
.settings-nav-icon { width: 22px; font-size: 16px; }

.settings-summary {
  grid-column: 2; grid-row: 2;
  min-width: 0;
  padding: 12px 28px;
  border-bottom: 1px solid var(--border-subtle);
  background: linear-gradient(90deg, rgba(214, 255, 75, 0.06), transparent 72%);
  display: grid;
  grid-template-columns: auto auto auto minmax(0, 1fr);
  gap: 10px;
  align-items: center;
}

.summary-item {
  display: flex;
  align-items: baseline;
  gap: 5px;
  padding-right: 12px;
  border-right: 1px solid var(--border-subtle);
}
.summary-item strong { color: var(--accent-green); font-size: 17px; }
.summary-item span { color: var(--text-tertiary); font-size: 11px; }
.summary-item.warning strong { color: var(--accent-orange); }
.summary-help {
  min-width: 0;
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.45;
}

.settings-content {
  grid-column: 2; grid-row: 3;
  min-width: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 24px 34px 30px;
}

.settings-footer {
  grid-column: 1 / -1; grid-row: 4;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  padding: 14px 28px;
  display: flex;
  justify-content: flex-end;
  flex-shrink: 0;
  border-top-color: var(--border-subtle);
}

.quit-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 500;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid rgba(255, 77, 77, 0.2);
  background: rgba(255, 77, 77, 0.08);
  color: var(--accent-red);
}
.quit-btn:hover {
  background: rgba(255, 77, 77, 0.15);
  border-color: rgba(255, 77, 77, 0.4);
  color: #ff4444;
}

.preferences-section {
  margin-top: 32px;
  padding-top: 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  border-top-color: var(--border-subtle);
}
.section-title {
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 600;
}
.section-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.detect-refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 4px 10px;
  border: 1px solid rgba(84, 199, 236, 0.24);
  border-radius: var(--radius-sm);
  background: rgba(122, 215, 229, 0.08);
  color: var(--accent-cyan);
  cursor: pointer;
  font-size: 11px;
  border-color: rgba(122, 215, 229, 0.25);
}
.detect-refresh-btn:hover:not(:disabled) { background: rgba(122, 215, 229, 0.16); }
.detect-refresh-btn:disabled { cursor: wait; opacity: 0.7; }

.mini-spinner {
  width: 11px;
  height: 11px;
  border: 2px solid rgba(84, 199, 236, 0.25);
  border-top-color: var(--accent-cyan);
  border-radius: 50%;
  animation: settings-spin 0.8s linear infinite;
}
@keyframes settings-spin { to { transform: rotate(360deg); } }

.preference-toggle {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  cursor: pointer;
}
.preference-toggle:hover { background: rgba(255, 255, 255, 0.05); }
.preference-toggle input { width: 16px; height: 16px; margin-top: 2px; accent-color: var(--accent-green); }
.preference-toggle span { display: flex; flex-direction: column; gap: 3px; }
.preference-toggle strong { color: var(--text-primary); font-size: 13px; font-weight: 500; }
.preference-toggle small { color: var(--text-muted); font-size: 11px; line-height: 1.5; }

.app-page { max-width: 820px; padding: 4px 0 34px; }
.app-page-title { margin-bottom: 22px; }
.app-page-title h2 { margin-top: 6px; font-size: 28px; }
.app-page-hero { display: flex; align-items: center; gap: 20px; padding-bottom: 24px; border-bottom: 1px solid rgba(226,233,221,.1); }
.app-logo { width: 76px; height: 76px; display: grid; place-items: center; border-radius: 12px; background: linear-gradient(135deg, var(--accent-green), var(--accent-orange)); color: #17201e; font: 800 24px Bahnschrift, sans-serif; }
.app-page-hero h2 { margin: 5px 0; font-size: 28px; }
.app-page-hero p, .page-description { color: var(--text-tertiary); }
.about-meta { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 22px 0; color: var(--text-tertiary); }
.about-meta strong { color: var(--text-primary); }
.app-page h3 { margin: 28px 0 12px; font-size: 20px; }
.link-list { display: grid; gap: 7px; }
.thanks-list button { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; text-align: left; }
.thanks-list button span { color: var(--text-tertiary); font-size: 11px; }

.link-list button { width: fit-content; border: 0; background: none; color: var(--accent-cyan); cursor: pointer; font-size: 14px; }
.settings-field { display: grid; gap: 9px; margin: 18px 0; color: var(--text-secondary); font-size: 13px; }
.field-inline { display: flex; align-items: center; gap: 12px; min-width: 0; }
.path-chip { min-width: 0; max-width: 520px; overflow: hidden; padding: 11px 14px; border: 1px solid rgba(226,233,221,.12); border-radius: 10px; background: rgba(255,255,255,.05); color: var(--text-tertiary); font: 12px Consolas, monospace; text-overflow: ellipsis; white-space: nowrap; }
.number-input { width: 150px; min-height: 42px; padding: 0 12px; border: 1px solid rgba(226,233,221,.14); border-radius: 10px; background: rgba(255,255,255,.06); color: var(--text-primary); }
.settings-action-button { min-height: 42px; padding: 0 16px; border: 1px solid rgba(216,194,122,.42); border-radius: 10px; background: rgba(216,194,122,.15); color: var(--accent-green-strong); cursor: pointer; font-weight: 700; }
.settings-action-button:hover { background: rgba(216,194,122,.25); }
.settings-action-button.secondary { border-color: rgba(226,233,221,.16); background: rgba(255,255,255,.06); color: var(--text-secondary); }
.settings-action-button.danger { border-color: rgba(223,118,108,.4); color: #f0a39b; }
.settings-button-stack { display: grid; justify-items: start; gap: 10px; }
.segmented-control { display: inline-flex; overflow: hidden; border: 1px solid rgba(226,233,221,.16); border-radius: 10px; background: rgba(255,255,255,.04); }
.segmented-control button { min-width: 96px; min-height: 42px; border: 0; border-right: 1px solid rgba(226,233,221,.12); background: transparent; color: var(--text-secondary); cursor: pointer; }
.segmented-control button:last-child { border-right: 0; }
.segmented-control button.active { background: rgba(143,183,166,.24); color: var(--text-primary); }
.placeholder-card { margin-top: 24px; padding: 22px; border: 1px dashed rgba(226,233,221,.22); border-radius: 10px; color: var(--text-tertiary); }

@media (max-width: 640px) {
  .settings-header { padding: 22px 20px 18px; }
  .settings-content { padding: 18px 20px 22px; }
  .settings-footer { padding: 12px 20px; }
  .settings-panel { width: calc(100vw - 20px); max-height: 92vh; }
  .close-btn { top: 20px; right: 18px; }
}

@media (max-width: 760px) {
  .settings-panel { width: calc(100vw - 20px); height: calc(100vh - 20px); grid-template-columns: 1fr; grid-template-rows: auto auto minmax(0, 1fr) auto; }
  .settings-nav { grid-column: 1; grid-row: 2; flex-direction: row; overflow-x: auto; overflow-y: hidden; padding: 8px 12px; border-right: 0; border-bottom: 1px solid rgba(216, 194, 122, 0.16); }
  .settings-nav-item { flex: 0 0 auto; width: auto; }
  .settings-summary, .settings-content { grid-column: 1; }
  .settings-summary { grid-row: 3; }
  .settings-content { grid-row: 4; }
  .settings-footer { grid-row: 5; }
}
</style>
