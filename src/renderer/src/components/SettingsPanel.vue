<template>
  <div class="settings-overlay" role="dialog" aria-modal="true" aria-labelledby="settings-title" @click.self="store.showSettings = false">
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
        <div v-if="activeSection === 'games' || activeSection === 'launch'" class="library-section">
          <div class="content-caption">{{ activeSection === 'games' ? '&#x6E38;&#x620F;&#x5E93;&#x4E0E;&#x7EF4;&#x62A4;' : '&#x542F;&#x52A8;&#x9009;&#x9879;' }}</div>
          <div v-for="company in store.companies" :key="company.id" class="company-group">
            <div class="company-header">
              <span class="company-name">{{ company.name }}</span>
              <span class="company-en">{{ company.nameEn }}</span>
            </div>

            <div v-for="game in company.games" :key="game.id" class="game-row">
              <div class="game-icon-small" :class="game.id">
                {{ game.name.charAt(0) }}
              </div>
              <div class="game-path-info">
                <div class="game-title-line">
                  <span class="game-name">{{ game.name }}</span>
                  <span v-if="activeSection === 'games' && playtimeSummary[game.id]" class="playtime-inline">
                    &#x7D2F;&#x8BA1; {{ formatDuration(playtimeSummary[game.id].totalMs) }}
                  </span>
                </div>
                <span class="game-path" :class="{ custom: store.customPaths[game.id], detected: !store.customPaths[game.id] && gamePaths[game.id], invalid: store.invalidPaths[game.id] }">
                  {{ displayPath(game.id) }}
                </span>

                <div v-if="activeSection === 'games'" class="maintenance-actions">
                  <button class="maintenance-btn" :disabled="maintenanceState[game.id]?.busy" @click="checkUpdate(game.id)">
                    {{ maintenanceState[game.id]?.checking ? '\u68c0\u67e5\u4e2d\u2026' : '\u68c0\u67e5\u66F4\u65B0' }}
                  </button>
                  <button v-if="maintenanceState[game.id]?.updateAvailable" class="maintenance-btn update" :disabled="maintenanceState[game.id]?.busy" @click="updateGame(game.id)">
                    {{ maintenanceState[game.id]?.action === 'update' && maintenanceState[game.id]?.busy ? '\u66F4\u65B0\u4E2D\u2026' : '\u66F4\u65B0\u6E38\u620F' }}
                  </button>
                  <button class="maintenance-btn" :disabled="maintenanceState[game.id]?.busy || !gamePaths[game.id]" @click="repairGame(game.id)">
                    {{ maintenanceState[game.id]?.action === 'repair' && maintenanceState[game.id]?.busy ? '\u4FEE\u590D\u4E2D\u2026' : '\u4FEE\u590D\u6E38\u620F' }}
                  </button>
                  <button class="maintenance-btn danger" :disabled="maintenanceState[game.id]?.busy" @click="reinstallGame(game.id)">
                    {{ maintenanceState[game.id]?.action === 'reinstall' && maintenanceState[game.id]?.busy ? '\u91CD\u88C5\u4E2D\u2026' : '\u91CD\u88C5\u6E38\u620F' }}
                  </button>
                  <button v-if="gamePaths[game.id] && !store.invalidPaths[game.id]" class="maintenance-btn danger uninstall" :disabled="maintenanceState[game.id]?.busy" @click="uninstallGame(game.id)">
                    {{ maintenanceState[game.id]?.action === 'uninstall' && maintenanceState[game.id]?.busy ? '\u5378\u8F7D\u4E2D\u2026' : '\u5378\u8F7D\u6E38\u620F' }}
                  </button>
                </div>
                <span v-if="activeSection === 'games' && maintenanceState[game.id]?.message" class="maintenance-message" :class="{ error: maintenanceState[game.id]?.error }">
                  {{ maintenanceState[game.id]?.message }}
                </span>

                <details v-if="activeSection === 'launch'" class="advanced-options" :open="Boolean(store.launchArgs[game.id] || getOption(game.id, 'popupWindow') || getOption(game.id, 'useD3d12'))">
                  <summary>&#x9AD8;&#x7EA7;&#x542F;&#x52A8;&#x9009;&#x9879;</summary>
                  <div class="preset-row">
                    <select class="preset-select" :value="store.activePresets[game.id] || ''" @change="applyPreset(game.id, ($event.target as HTMLSelectElement).value)">
                      <option value="">&#x5F53;&#x524D;&#x914D;&#x7F6E;</option>
                      <option v-for="name in Object.keys(store.launchPresets[game.id] || {})" :key="name" :value="name">{{ name }}</option>
                    </select>
                    <input v-model="presetNames[game.id]" class="preset-input" placeholder="&#x9884;&#x8BBE;&#x540D;&#x79F0;" @keydown.enter="savePreset(game.id)" />
                    <button class="preset-save" @click="savePreset(game.id)">&#x4FDD;&#x5B58;&#x9884;&#x8BBE;</button>
                    <button v-if="store.activePresets[game.id]" class="preset-rename" title="&#x91CD;&#x547D;&#x540D;&#x5F53;&#x524D;&#x9884;&#x8BBE;" @click="renamePreset(game.id)">&#x91CD;&#x547D;&#x540D;</button>
                    <button v-if="store.activePresets[game.id]" class="preset-delete" title="&#x5220;&#x9664;&#x5F53;&#x524D;&#x9884;&#x8BBE;" @click="removePreset(game.id)">?</button>
                  </div>
                  <div class="args-row">
                    <span class="args-label">&#x542F;&#x52A8;&#x53C2;&#x6570;</span>
                    <input class="args-input" :value="store.launchArgs[game.id] || ''" @input="updateArgs(game.id, ($event.target as HTMLInputElement).value)" placeholder="&#x4F8B;&#x5982;: -window-mode exclusive" />
                  </div>
                  <div class="options-row">
                    <label class="option-toggle" :class="{ active: getOption(game.id, 'popupWindow') }">
                      <input type="checkbox" :checked="getOption(game.id, 'popupWindow')" @change="toggleOption(game.id, 'popupWindow', ($event.target as HTMLInputElement).checked)" />
                      <span class="toggle-label">&#x65E0;&#x8FB9;&#x6846;&#x7A97;&#x53E3;</span>
                      <span class="toggle-desc">-popupwindow</span>
                    </label>
                    <label class="option-toggle" :class="{ active: getOption(game.id, 'useD3d12') }">
                      <input type="checkbox" :checked="getOption(game.id, 'useD3d12')" @change="toggleOption(game.id, 'useD3d12', ($event.target as HTMLInputElement).checked)" />
                      <span class="toggle-label">&#x5F3A;&#x5236; DX12</span>
                      <span class="toggle-desc">-use-d3d12</span>
                    </label>
                  </div>
                </details>
              </div>
              <div class="game-actions">
                <button class="browse-btn" @click="browsePath(game.id)">&#x5B9A;&#x4F4D;</button>
                <button v-if="store.customPaths[game.id]" class="clear-btn" @click="clearPath(game.id)">&#x6E05;&#x9664;</button>
              </div>
            </div>
          </div>
        </div>

        <section v-if="activeSection === 'general'" class="preferences-section">
          <div class="section-title-row">
            <div class="section-title">&#x5E94;&#x7528;&#x884C;&#x4E3A;</div>
            <button class="detect-refresh-btn" :disabled="store.isDetecting" @click="refreshGames">
              <span v-if="store.isDetecting" class="mini-spinner"></span>
              {{ store.isDetecting ? '\u68C0\u6D4B\u4E2D' : '\u91CD\u65B0\u68C0\u6D4B\u6E38\u620F' }}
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
          <label class="preference-toggle">
            <input v-model="store.useDynamicBackgrounds" type="checkbox" @change="store.saveSettings()" />
            <span><strong>&#x542F;&#x7528;&#x52A8;&#x6001;&#x6E38;&#x620F;&#x80CC;&#x666F;</strong><small>&#x652F;&#x6301;&#x52A8;&#x6001;&#x80CC;&#x666F;&#x7684;&#x6E38;&#x620F;&#x53EF;&#x5728;&#x8BE6;&#x60C5;&#x9875;&#x5207;&#x6362;&#x52A8;&#x6001;&#x6216;&#x9759;&#x6001;&#x663E;&#x793A;</small></span>
          </label>
        </section>

        <section v-if="activeSection === 'about'" class="app-page about-page">
          <div class="app-page-hero"><div class="app-logo">YZ</div><div><span class="section-label">YUZURI</span><h2>&#x4E8C;&#x6E38;&#x542F;&#x52A8;&#x5668;</h2><p>&#x6E38;&#x620F;&#x5BA2;&#x6237;&#x7AEF;&#x7EDF;&#x4E00;&#x7BA1;&#x7406;&#x5DE5;&#x5177;</p></div></div>
          <div class="about-meta"><span>&#x5F53;&#x524D;&#x7248;&#x672C;</span><strong>1.0.0</strong><span>&#x6784;&#x5EFA;&#x7248;&#x672C;</span><strong>2026.07</strong></div>
          <button class="settings-action-button" @click="refreshGames">&#x68C0;&#x67E5;&#x66F4;&#x65B0;</button>
          <h3>&#x76F8;&#x5173;&#x94FE;&#x63A5;</h3><div class="link-list"><button>????</button><button>????</button><button>????</button><button>????</button></div>
        </section>

        <section v-if="activeSection === 'downloads'" class="app-page">
          <div class="app-page-title"><span class="section-label">DOWNLOADS</span><h2>&#x4E0B;&#x8F7D;</h2></div>
          <label class="settings-field"><span>&#x9ED8;&#x8BA4;&#x5B89;&#x88C5;&#x8DEF;&#x5F84;</span><div class="field-inline"><button class="settings-action-button" @click="chooseDownloadPath">&#x5B9A;&#x4F4D;</button><span class="path-chip">{{ downloadPath }}</span></div></label>
          <label class="preference-toggle"><input v-model="store.useDynamicBackgrounds" type="checkbox" @change="store.saveSettings()" /><span><strong>&#x4E0B;&#x8F7D;&#x540E;&#x81EA;&#x52A8;&#x6821;&#x9A8C;&#x6587;&#x4EF6;</strong><small>&#x786E;&#x4FDD;&#x4E0B;&#x8F7D;&#x5185;&#x5BB9;&#x5B8C\u6574\u53EF\u7528;</small></span></label>
          <label class="settings-field"><span>&#x901F;&#x5EA6;&#x9650;&#x5236;</span><div class="field-inline"><input class="number-input" value="0" type="number" min="0" /><span>KB/s?0 ??????</span></div></label>
        </section>

        <section v-if="activeSection === 'files'" class="app-page">
          <div class="app-page-title"><span class="section-label">DATA & LOGS</span><h2>&#x6587;&#x4EF6;&#x7BA1;&#x7406;</h2></div>
          <p class="page-description">&#x7BA1;&#x7406;&#x4E2A;&#x4EBA;&#x6570;&#x636E;&#x3001;&#x914D;&#x7F6E;&#x4E0E;&#x542F;&#x52A8;&#x5668;&#x65E5;&#x5FD7;&#x3002;</p>
          <div class="settings-button-stack"><button class="settings-action-button" @click="chooseDownloadPath">&#x91CD;&#x65B0;&#x9009;&#x62E9;&#x6570;&#x636E;&#x6587;&#x4EF6;&#x5939;</button><button class="settings-action-button secondary">&#x5907;&#x4EFD;&#x8BBE;&#x7F6E;</button><button class="settings-action-button danger">&#x5220;&#x9664;&#x6240;&#x6709;&#x8BBE;&#x7F6E;</button></div>
          <h3>&#x65E5;&#x5FD7;</h3><button class="settings-action-button secondary">&#x6253;&#x5F00;&#x65E5;&#x5FD7;&#x6587;&#x4EF6;&#x5939;</button>
        </section>

        <section v-if="activeSection === 'screenshots'" class="app-page">
          <div class="app-page-title"><span class="section-label">SCREEN CAPTURE</span><h2>&#x6E38;&#x620F;&#x622A;&#x56FE;</h2></div>
          <p class="page-description">&#x5185;&#x7F6E;&#x622A;&#x56FE;&#x529F;&#x80FD;&#x5C06;&#x56FE;&#x7247;&#x4FDD;&#x5B58;&#x5230;&#x6307;&#x5B9A;&#x6587;&#x4EF6;&#x5939;&#x3002;</p>
          <label class="settings-field"><span>&#x622A;&#x56FE;&#x6587;&#x4EF6;&#x5939;</span><div class="field-inline"><button class="settings-action-button" @click="chooseScreenshotPath">&#x4FEE;&#x6539;&#x6587;&#x4EF6;&#x5939;</button><span class="path-chip">{{ screenshotPath || '&#x672A;&#x8BBE;&#x7F6E;' }}</span></div></label>
          <h3>&#x5176;&#x4ED6;&#x9009;&#x9879;</h3><div class="segmented-control"><button :class="{ active: screenshotFormat === 'png' }" @click="screenshotFormat = 'png'">PNG</button><button :class="{ active: screenshotFormat === 'avif' }" @click="screenshotFormat = 'avif'">AVIF</button><button :class="{ active: screenshotFormat === 'jpeg' }" @click="screenshotFormat = 'jpeg'">JPEG XL</button></div>
          <label class="preference-toggle"><input v-model="autoScreenshot" type="checkbox" /><span><strong>&#x81EA;&#x52A8;&#x590D;&#x5236;&#x622A;&#x56FE;&#x6587;&#x4EF6;</strong><small>&#x5728;&#x622A;&#x56FE;&#x540E;&#x5C06;&#x6587;&#x4EF6;&#x540C;&#x6B65;&#x5230;&#x76F8;&#x5173;&#x76EE;&#x5F55;</small></span></label>
        </section>

        <section v-if="activeSection === 'shortcuts' || activeSection === 'gamepad' || activeSection === 'advanced' || activeSection === 'toolbox'" class="app-page">
          <div class="app-page-title"><span class="section-label">INPUT & TOOLS</span><h2>{{ activeSection === 'shortcuts' ? '&#x952E;&#x76D8;&#x5FEB;&#x6377;&#x952E;' : activeSection === 'gamepad' ? '&#x624B;&#x67C4;&#x589E;&#x5F3A;' : activeSection === 'advanced' ? '&#x9AD8;&#x7EA7;' : '&#x5DE5;&#x5177;&#x7BB1;' }}</h2></div>
          <p class="page-description">&#x8FD9;&#x4E9B;&#x8BBE;&#x7F6E;&#x5C06;&#x4F1A;&#x5728;&#x540E;&#x7EED;&#x7248;&#x672C;&#x4E2D;&#x4E0E;&#x5BF9;&#x5E94;&#x529F;&#x80FD;&#x8054;&#x52A8;&#x3002;</p>
          <label class="preference-toggle"><input type="checkbox" checked /><span><strong>&#x542F;&#x7528;&#x8BE5;&#x6A21;&#x5757;</strong><small>&#x53EF;&#x5728;&#x542F;&#x52A8;&#x5668;&#x5185;&#x5FEB;&#x901F;&#x8BBF;&#x95EE;&#x3002;</small></span></label>
          <div class="placeholder-card">&#x5F53;&#x524D;&#x6A21;&#x5757;&#x6682;&#x65E0;&#x66F4;&#x591A;&#x53EF;&#x914D;&#x7F6E;&#x9879;</div>
        </section>

        <section v-if="activeSection === 'history'" class="history-section">
          <div class="section-title">&#x6E38;&#x620F;&#x65F6;&#x957F;</div>
          <div class="playtime-cards">
            <div class="playtime-card"><span>&#x4ECA;&#x65E5;</span><strong>{{ formatDuration(totalPlaytime.todayMs) }}</strong></div>
            <div class="playtime-card"><span>&#x672C;&#x5468;</span><strong>{{ formatDuration(totalPlaytime.weekMs) }}</strong></div>
            <div class="playtime-card"><span>&#x7D2F;&#x8BA1;</span><strong>{{ formatDuration(totalPlaytime.totalMs) }}</strong></div>
          </div>
        </section>

        <details v-if="activeSection === 'history'" class="launch-log-section" :open="logsOpen" @toggle="logsOpen = ($event.target as HTMLDetailsElement).open">
          <summary>
            <span>&#x6700;&#x8FD1;&#x542F;&#x52A8;&#x8BB0;&#x5F55;</span>
            <button class="log-refresh-btn" title="&#x5237;&#x65B0;&#x542F;&#x52A8;&#x8BB0;&#x5F55;" @click.prevent="loadLaunchLogs">?</button>
          </summary>
          <div v-if="isLoadingLogs" class="log-empty">&#x6B63;&#x5728;&#x8BFB;&#x53D6;&#x542F;&#x52A8;&#x8BB0;&#x5F55;...</div>
          <div v-else-if="launchLogs.length === 0" class="log-empty">&#x6682;&#x65E0;&#x542F;&#x52A8;&#x8BB0;&#x5F55;</div>
          <div v-else class="log-list">
            <div v-for="(log, index) in launchLogs" :key="`${log.time}-${index}`" class="log-entry" :class="{ failed: !log.success }">
              <div class="log-status" :class="{ success: log.success }">{{ log.success ? '\u6210\u529F' : '\u5931\u8D25' }}</div>
              <div class="log-main">
                <div class="log-title"><span>{{ gameName(log.gameId) }}</span><span class="log-source">{{ log.source === 'tray' ? '\u6258\u76D8' : '\u7A97\u53E3' }}</span></div>
                <div class="log-meta">{{ formatLogTime(log.time) }}<span v-if="log.code"> ? {{ log.code }}</span></div>
                <div v-if="log.error" class="log-error">{{ log.error }}</div>
              </div>
            </div>
          </div>
        </details>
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
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useGameStore } from '../stores/game'

const store = useGameStore()
const gamePaths = store.gamePaths
const presetNames = reactive<Record<string, string>>({})
const launchLogs = ref<Awaited<ReturnType<typeof window.api.getLaunchLogs>>>([])
const isLoadingLogs = ref(false)
const logsOpen = ref(true)
const saveIndicator = ref('')
const appLanguage = ref('system')
const downloadPath = ref('C:\\Games')
const screenshotPath = ref('')
const screenshotFormat = ref('png')
const autoScreenshot = ref(true)
type SettingsSection = 'games' | 'launch' | 'about' | 'general' | 'downloads' | 'files' | 'screenshots' | 'shortcuts' | 'gamepad' | 'advanced' | 'toolbox' | 'history'
const activeSection = ref<SettingsSection>('games')
const sectionItems: Array<{ id: SettingsSection; label: string; icon: string }> = [
  { id: 'about', label: '\u5173\u4e8e', icon: '\u24d8' },
  { id: 'general', label: '\u5e38\u89c4', icon: '\u25c8' },
  { id: 'downloads', label: '\u4e0b\u8f7d', icon: '\u21d3' },
  { id: 'files', label: '\u6587\u4ef6\u7ba1\u7406', icon: '\u2261' },
  { id: 'screenshots', label: '\u6e38\u620f\u622a\u56fe', icon: '\u25a7' },
  { id: 'shortcuts', label: '\u952e\u76d8\u5feb\u6377\u952e', icon: '\u2328' },
  { id: 'gamepad', label: '\u624b\u67c4\u589e\u5f3a', icon: '\u25c7' },
  { id: 'advanced', label: '\u9ad8\u7ea7', icon: '\u2699' },
  { id: 'toolbox', label: '\u5de5\u5177\u7bb1', icon: '\u2692' },
  { id: 'games', label: '\u6e38\u620f\u7ba1\u7406', icon: '\u2302' },
  { id: 'launch', label: '\u542f\u52a8\u9009\u9879', icon: '\u25b6' },
  { id: 'history', label: '\u6e38\u73a9\u8bb0\u5f55', icon: '\u25f7' }
]
const activeSectionDescription = computed(() => ({
  about: '\u5173\u4e8e\u542f\u52a8\u5668\u4e0e\u5f00\u53d1\u4fe1\u606f',
  general: '\u5e94\u7528\u884c\u4e3a\u4e0e\u5173\u95ed\u7a97\u53e3\u9009\u9879',
  downloads: '\u9ed8\u8ba4\u5b89\u88c5\u8def\u5f84\u4e0e\u4e0b\u8f7d\u9009\u9879',
  files: '\u7ba1\u7406\u6570\u636e\u6587\u4ef6\u5939\u4e0e\u542f\u52a8\u5668\u65e5\u5fd7',
  screenshots: '\u6e38\u620f\u622a\u56fe\u8def\u5f84\u3001\u5feb\u6377\u952e\u4e0e\u56fe\u7247\u683c\u5f0f',
  shortcuts: '\u914d\u7f6e\u542f\u52a8\u5668\u4e0e\u622a\u56fe\u5feb\u6377\u952e',
  gamepad: '\u8bbe\u7f6e\u624b\u67c4\u4e0e\u8f93\u5165\u589e\u5f3a',
  advanced: '\u9ad8\u7ea7\u8bca\u65ad\u4e0e\u5b9e\u9a8c\u6027\u9009\u9879',
  toolbox: '\u5feb\u901f\u8bbf\u95ee\u5b9e\u7528\u5de5\u5177',
  games: '\u7ba1\u7406\u6e38\u620f\u8def\u5f84\u3001\u66f4\u65b0\u3001\u4fee\u590d\u4e0e\u91cd\u88c5',
  launch: '\u4e3a\u6bcf\u4e2a\u6e38\u620f\u914d\u7f6e\u542f\u52a8\u53c2\u6570\u4e0e\u9884\u8bbe',
  history: '\u67e5\u770b\u6700\u8fd1\u542f\u52a8\u8bb0\u5f55\u548c\u6e38\u620f\u65f6\u957f'
}[activeSection.value]))
const allGames = computed(() => store.companies.flatMap(company => company.games))
const totalGameCount = computed(() => allGames.value.length)
const installedCount = computed(() => allGames.value.filter(game => !!(store.customPaths[game.id] || gamePaths[game.id]) && !store.invalidPaths[game.id]).length)
const invalidCount = computed(() => allGames.value.filter(game => !!store.invalidPaths[game.id]).length)

interface MaintenanceState { busy?: boolean; checking?: boolean; updateAvailable?: boolean; action?: 'update' | 'repair' | 'reinstall' | 'uninstall'; message?: string; error?: boolean }
const maintenanceState = reactive<Record<string, MaintenanceState>>({})
const playtimeSummary = reactive<Record<string, { totalMs: number; todayMs: number; weekMs: number; lastPlayedAt: number | null }>>({})
const totalPlaytime = reactive({ totalMs: 0, todayMs: 0, weekMs: 0 })
let removePathMigrationListener: (() => void) | null = null

function closeOnEscape(event: KeyboardEvent) {
  if (event.key === 'Escape') store.showSettings = false
}

onMounted(() => {
  window.addEventListener('keydown', closeOnEscape)
  void loadLaunchLogs()
  void loadPlaytime()
  removePathMigrationListener = window.api.onGamePathMigrated(() => { void store.refreshGames(); showSaveIndicator() })
})
onUnmounted(() => {
  window.removeEventListener('keydown', closeOnEscape)
  removePathMigrationListener?.()
})

async function chooseDownloadPath() {
  const path = await window.api.openFolderDialog()
  if (path) downloadPath.value = path
}

async function chooseScreenshotPath() {
  const path = await window.api.openFolderDialog()
  if (path) screenshotPath.value = path
}

async function loadLaunchLogs() {
  isLoadingLogs.value = true
  try {
    launchLogs.value = await window.api.getLaunchLogs(80)
  } finally {
    isLoadingLogs.value = false
  }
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
  totalPlaytime.totalMs = sessions.reduce((sum, session) => sum + session.durationMs, 0)
  totalPlaytime.todayMs = sessions.reduce((sum, session) => sum + Math.max(0, (session.endedAt ?? Date.now()) - Math.max(session.startedAt, todayStart)), 0)
  totalPlaytime.weekMs = sessions.reduce((sum, session) => sum + Math.max(0, (session.endedAt ?? Date.now()) - Math.max(session.startedAt, weekStart)), 0)
}

function stateFor(gameId: string): MaintenanceState {
  if (!maintenanceState[gameId]) maintenanceState[gameId] = {}
  return maintenanceState[gameId]
}

async function checkUpdate(gameId: string) {
  const state = stateFor(gameId)
  state.checking = true
  state.error = false
  state.message = ''
  try {
    const result = await window.api.checkGameUpdate(gameId, gamePaths[gameId] || undefined)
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
    const result = await window.api.updateGame(gameId, gamePaths[gameId] || undefined)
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
  if (!gamePaths[gameId]) return
  const state = stateFor(gameId)
  state.busy = true
  state.action = 'repair'
  state.error = false
  state.message = '\u6b63\u5728\u4e0b\u8f7d\u5e76\u8986\u76d6\u4fee\u590d\u5305\uff0c\u8bf7\u52ff\u5173\u95ed\u542f\u52a8\u5668\u2026'
  try {
    const result = await window.api.repairGame(gameId, gamePaths[gameId] || undefined)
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
  if (!gamePaths[gameId]) return
  if (!window.confirm('\u5378\u8f7d\u4f1a\u5220\u9664\u6574\u4e2a\u6e38\u620f\u5b89\u88c5\u6587\u4ef6\u5939\uff0c\u4e14\u65e0\u6cd5\u6062\u590d\uff0c\u662f\u5426\u7ee7\u7eed\uff1f')) return

  const state = stateFor(gameId)
  state.busy = true
  state.action = 'uninstall'
  state.error = false
  state.message = '\u6b63\u5728\u5378\u8f7d\u6e38\u620f\uff0c\u8bf7\u7a0d\u5019\u2026'
  try {
    const result = await window.api.uninstallGame(gameId, gamePaths[gameId] || undefined)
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
    const result = await window.api.reinstallGame(gameId, gamePaths[gameId] || undefined)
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

function formatLogTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', { hour12: false })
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
  showSaveIndicator()
}

async function browsePath(gameId: string) {
  const path = await window.api.openFileDialog()
  if (path) {
    await store.setGamePath(gameId, path)
    showSaveIndicator()
  }
}

async function clearPath(gameId: string) {
  await store.setGamePath(gameId, null)
  showSaveIndicator()
}

async function updateArgs(gameId: string, args: string) {
  store.launchArgs[gameId] = args
  await store.saveSettings()
  showSaveIndicator()
}

function savePreset(gameId: string) {
  const name = presetNames[gameId]?.trim()
  if (!name) return
  if (store.launchPresets[gameId]?.[name] && !window.confirm('预设已存在，是否覆盖当前配置？')) return
  store.saveLaunchPreset(gameId, name)
  presetNames[gameId] = ''
}

function renamePreset(gameId: string) {
  const oldName = store.activePresets[gameId]
  if (!oldName) return
  const nextName = window.prompt('请输入新的预设名称', oldName)?.trim()
  if (!nextName || nextName === oldName) return
  if (store.launchPresets[gameId]?.[nextName]) {
    window.alert('该名称的预设已存在。')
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
</script>

<style scoped>

.settings-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(5, 7, 9, 0.78);
  backdrop-filter: blur(12px);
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
  width: min(840px, calc(100vw - 28px));
  max-height: min(88vh, 820px);
  background: var(--bg-secondary);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: panel-in 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: var(--shadow-panel);
}

@keyframes panel-in {
  from {
    opacity: 0;
    transform: scale(0.95) translateY(10px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

.settings-header {
  padding: 24px 28px 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  position: relative;
  border-bottom-color: var(--border-subtle);
  background: rgba(255, 255, 255, 0.02);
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
  display: flex;
  gap: 6px;
  padding: 10px 18px;
  border-bottom: 1px solid var(--border-subtle);
  background: rgba(0, 0, 0, 0.14);
  overflow-x: auto;
}

.settings-nav-item {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 34px;
  padding: 7px 12px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
  font-size: 12px;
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

.settings-nav-icon {
  width: 14px;
  color: currentColor;
  font-size: 14px;
  line-height: 1;
  text-align: center;
}

.settings-summary {
  display: grid;
  grid-template-columns: auto auto auto minmax(0, 1fr);
  gap: 10px;
  align-items: center;
  padding: 12px 28px;
  border-bottom: 1px solid var(--border-subtle);
  background: linear-gradient(90deg, rgba(214, 255, 75, 0.06), transparent 72%);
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
  padding: 22px 28px 26px;
  overflow-y: auto;
  min-height: 0;
}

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

.history-section { margin-top: 2px; }
.playtime-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
.playtime-card { padding: 10px; border: 1px solid rgba(255,255,255,.08); border-radius: 8px; background: rgba(255,255,255,.035); }
.playtime-card span { display: block; color: var(--text-tertiary); font-size: 11px; }
.playtime-card strong { display: block; margin-top: 4px; color: var(--text-primary); font-size: 15px; }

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

/* Launch Option Toggles */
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

.preferences-section {
  margin-top: 32px;
  padding-top: 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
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

.detect-refresh-btn:hover:not(:disabled) {
  background: rgba(122, 215, 229, 0.16);
}

.detect-refresh-btn:disabled {
  cursor: wait;
  opacity: 0.7;
}

.mini-spinner {
  width: 11px;
  height: 11px;
  border: 2px solid rgba(84, 199, 236, 0.25);
  border-top-color: var(--accent-cyan);
  border-radius: 50%;
  animation: settings-spin 0.8s linear infinite;
}

@keyframes settings-spin {
  to { transform: rotate(360deg); }
}

.preference-toggle {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.preference-toggle:hover {
  background: rgba(255, 255, 255, 0.05);
}

.preference-toggle input {
  width: 16px;
  height: 16px;
  margin-top: 2px;
  accent-color: var(--accent-green);
}

.preference-toggle span {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.preference-toggle strong {
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 500;
}

.preference-toggle small {
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.5;
}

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

.settings-footer {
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
  border-radius: 8px;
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

@media (max-width: 640px) {
  .settings-header {
    padding: 22px 20px 18px;
  }

  .settings-content {
    padding: 18px 20px 22px;
  }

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

  .settings-footer {
    padding: 12px 20px;
  }

  .settings-panel {
    width: calc(100vw - 20px);
    max-height: 92vh;
  }

  .close-btn {
    top: 20px;
    right: 18px;
  }
}

.settings-header::before {
  content: '';
  position: absolute;
  top: 0;
  left: 28px;
  right: 28px;
  height: 2px;
  background: var(--accent-green);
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

.preferences-section,
.launch-log-section {
  border-top-color: var(--border-subtle);
}

.log-status,
.log-error {
  color: var(--accent-red);
}

.browse-btn,
.clear-btn,
.quit-btn {
  border-radius: var(--radius-sm);
}

.clear-btn,
.quit-btn {
  border-color: rgba(255, 107, 120, 0.22);
  background: rgba(255, 107, 120, 0.08);
  color: var(--accent-red);
}

.clear-btn:hover,
.quit-btn:hover {
  border-color: rgba(255, 107, 120, 0.42);
  background: rgba(255, 107, 120, 0.15);
  color: #ff9aa3;
}
</style>





<style scoped>
.settings-overlay { background: rgba(2, 6, 10, 0.78); backdrop-filter: blur(12px); }
.settings-panel { border: 1px solid rgba(190, 224, 236, 0.16); border-radius: 22px; box-shadow: 0 32px 90px rgba(0, 0, 0, 0.54), inset 0 1px 0 rgba(255, 255, 255, 0.05); }
.settings-nav { border-right-color: rgba(190, 224, 236, 0.1); background: rgba(6, 12, 17, 0.46); }
.settings-nav-item { border-radius: 10px; margin: 3px 8px; }
.settings-nav-item.active { box-shadow: inset 3px 0 0 var(--accent-green), 0 8px 20px rgba(0, 0, 0, 0.14); }
.game-row { border-color: rgba(190, 224, 236, 0.1); border-radius: 14px; background: rgba(255, 255, 255, 0.025); }
.game-row:hover { border-color: rgba(122, 215, 229, 0.24); background: rgba(122, 215, 229, 0.045); }
.maintenance-btn { border-radius: 999px; }
</style>

<style scoped>

.settings-overlay { background: rgba(6, 10, 10, 0.84); }
.settings-panel { border-radius: 2px; border-color: rgba(216, 194, 122, 0.3); background: #151a1a; }
.settings-panel::before { content: 'OPERATIONS  /  CONFIGURATION'; position: absolute; top: 10px; right: 18px; z-index: 2; color: rgba(216, 194, 122, 0.36); font: 10px Consolas, monospace; letter-spacing: 1.5px; pointer-events: none; }
.settings-nav { background: #101515; border-right-color: rgba(216, 194, 122, 0.16); }
.settings-nav-item { border-radius: 2px; margin: 3px 8px; }
.settings-nav-item.active { box-shadow: inset 3px 0 0 var(--accent-green), 0 8px 20px rgba(0, 0, 0, 0.14); background: rgba(216, 194, 122, 0.12); color: var(--accent-green); }
.game-row { border-radius: 2px; border-color: rgba(226, 233, 221, 0.14); background: rgba(255, 255, 255, 0.025); }
.game-row:hover { border-color: rgba(216, 194, 122, 0.36); background: rgba(216, 194, 122, 0.06); }
.maintenance-btn { border-radius: 2px; border-color: rgba(226, 233, 221, 0.18); font-family: Consolas, monospace; }
.maintenance-btn.update { border-color: rgba(216, 194, 122, 0.5); background: rgba(216, 194, 122, 0.12); color: var(--accent-green-strong); }
.maintenance-btn.danger { border-color: rgba(223, 118, 108, 0.4); color: #f0a39b; }

</style>

<style scoped>
.app-page { max-width: 820px; padding: 4px 0 34px; }
.app-page-title { margin-bottom: 22px; }.app-page-title h2 { margin-top: 6px; font-size: 28px; }
.app-page-hero { display: flex; align-items: center; gap: 20px; padding-bottom: 24px; border-bottom: 1px solid rgba(226,233,221,.1); }.app-logo { width: 76px; height: 76px; display: grid; place-items: center; border-radius: 12px; background: linear-gradient(135deg, var(--accent-green), var(--accent-orange)); color: #17201e; font: 800 24px Bahnschrift, sans-serif; }.app-page-hero h2 { margin: 5px 0; font-size: 28px; }.app-page-hero p, .page-description { color: var(--text-tertiary); }
.about-meta { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 22px 0; color: var(--text-tertiary); }.about-meta strong { color: var(--text-primary); }.app-page h3 { margin: 28px 0 12px; font-size: 20px; }.link-list { display: grid; gap: 7px; }.link-list button { width: fit-content; border: 0; background: none; color: var(--accent-cyan); cursor: pointer; font-size: 14px; }
.settings-field { display: grid; gap: 9px; margin: 18px 0; color: var(--text-secondary); font-size: 13px; }.field-inline { display: flex; align-items: center; gap: 12px; min-width: 0; }.path-chip { min-width: 0; max-width: 520px; overflow: hidden; padding: 11px 14px; border: 1px solid rgba(226,233,221,.12); border-radius: 10px; background: rgba(255,255,255,.05); color: var(--text-tertiary); font: 12px Consolas, monospace; text-overflow: ellipsis; white-space: nowrap; }.number-input { width: 150px; min-height: 42px; padding: 0 12px; border: 1px solid rgba(226,233,221,.14); border-radius: 10px; background: rgba(255,255,255,.06); color: var(--text-primary); }.settings-action-button { min-height: 42px; padding: 0 16px; border: 1px solid rgba(216,194,122,.42); border-radius: 10px; background: rgba(216,194,122,.15); color: var(--accent-green-strong); cursor: pointer; font-weight: 700; }.settings-action-button:hover { background: rgba(216,194,122,.25); }.settings-action-button.secondary { border-color: rgba(226,233,221,.16); background: rgba(255,255,255,.06); color: var(--text-secondary); }.settings-action-button.danger { border-color: rgba(223,118,108,.4); color: #f0a39b; }.settings-button-stack { display: grid; justify-items: start; gap: 10px; }.segmented-control { display: inline-flex; overflow: hidden; border: 1px solid rgba(226,233,221,.16); border-radius: 10px; background: rgba(255,255,255,.04); }.segmented-control button { min-width: 96px; min-height: 42px; border: 0; border-right: 1px solid rgba(226,233,221,.12); background: transparent; color: var(--text-secondary); cursor: pointer; }.segmented-control button:last-child { border-right: 0; }.segmented-control button.active { background: rgba(143,183,166,.24); color: var(--text-primary); }.placeholder-card { margin-top: 24px; padding: 22px; border: 1px dashed rgba(226,233,221,.22); border-radius: 10px; color: var(--text-tertiary); }
</style>

<style scoped>
/* Keep software settings in a vertical navigation layout so the content is never covered. */
.settings-panel {
  width: min(1180px, calc(100vw - 36px));
  height: min(900px, calc(100vh - 36px));
  max-height: none;
  display: grid;
  grid-template-columns: 228px minmax(0, 1fr);
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  align-content: stretch;
}
.settings-header { grid-column: 1 / -1; grid-row: 1; padding: 24px 30px 18px; }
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
}
.settings-nav-item {
  display: flex;
  justify-content: flex-start;
  width: 100%;
  min-height: 42px;
  padding: 9px 12px;
  margin: 0;
  font-size: 13px;
}
.settings-nav-icon { width: 22px; font-size: 16px; }
.settings-summary { grid-column: 2; grid-row: 2; min-width: 0; padding: 12px 28px; }
.settings-content { grid-column: 2; grid-row: 3; min-width: 0; min-height: 0; overflow-x: hidden; overflow-y: auto; padding: 24px 34px 30px; }
.settings-footer { grid-column: 1 / -1; grid-row: 4; }
.settings-panel::before { top: 12px; right: 22px; }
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
