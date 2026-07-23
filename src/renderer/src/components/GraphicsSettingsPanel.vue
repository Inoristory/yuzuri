<template>
  <div class="graphics-settings-content">
    <div v-if="!isMiHoYo" class="gs-empty">仅支持米哈游游戏</div>
    <div v-else-if="!settingsReady" class="gs-empty">读取中…</div>
    <div v-else-if="!settingsFound" class="gs-empty">未找到注册表设置</div>
    <div v-else class="gs-body">
        <section class="gs-group">
          <div class="gs-group-title">分辨率</div>
          <div class="gs-res">
            <select v-model="selectedPreset" class="gs-select" @change="applyPreset">
              <option value="custom">自定义</option>
              <option v-for="p in resolutionPresets" :key="p.label" :value="p.label">{{ p.label }}</option>
            </select>
            <div class="gs-res-xy">
              <input v-model.number="resWidth" type="number" min="640" max="7680" class="gs-num" @change="onResolutionChange" />
              <span class="gs-res-x">&times;</span>
              <input v-model.number="resHeight" type="number" min="480" max="4320" class="gs-num" @change="onResolutionChange" />
            </div>
            <label class="gs-fs-toggle"><input v-model="isFullScreen" type="checkbox" class="gs-switch" @change="saveResolution" /><i></i></label>
          </div>
        </section>
        <section v-if="gameId === 'starrail'" class="gs-group">
          <div class="gs-group-title">帧率</div>
          <div class="gs-fps">
            <label class="gs-opt" :class="{ on: starRailFPS === 0 }"><input type="radio" name="sfps" :value="0" v-model.number="starRailFPS" @change="saveStarRailFPS" /><span>30</span></label>
            <label class="gs-opt" :class="{ on: starRailFPS === 1 }"><input type="radio" name="sfps" :value="1" v-model.number="starRailFPS" @change="saveStarRailFPS" /><span>60</span></label>
            <label class="gs-opt" :class="{ on: starRailFPS === 2 }"><input type="radio" name="sfps" :value="2" v-model.number="starRailFPS" @change="saveStarRailFPS" /><span>120</span></label>
          </div>
        </section>
        <section v-if="gameId === 'starrail' && starRailGraphicsModel" class="gs-group">
          <div class="gs-group-title">画质</div>
          <div class="gs-grid">
            <label class="gs-card-item"><span class="gs-lbl">VSync</span><input v-model="starRailGraphicsModel.EnableVSync" type="checkbox" class="gs-switch sm" @change="saveStarRailGraphics" /><i></i></label>
            <label class="gs-card-item"><span class="gs-lbl">MetalFX</span><input v-model="starRailGraphicsModel.EnableMetalFXSU" type="checkbox" class="gs-switch sm" @change="saveStarRailGraphics" /><i></i></label>
            <label class="gs-card-item"><span class="gs-lbl">半透明</span><input v-model="starRailGraphicsModel.EnableHalfResTransparent" type="checkbox" class="gs-switch sm" @change="saveStarRailGraphics" /><i></i></label>
            <label class="gs-card-item"><span class="gs-lbl">自影</span><input v-model="starRailGraphicsModel.EnableSelfShadow" type="checkbox" class="gs-switch sm" true-value="1" false-value="0" @change="saveStarRailGraphics" /><i></i></label>
            <label class="gs-card-item"><span class="gs-lbl">精度</span><span class="gs-val">{{ starRailGraphicsModel.RenderScale?.toFixed(1) }}</span><input v-model.number="starRailGraphicsModel.RenderScale" type="range" min="0.6" max="2.0" step="0.1" class="gs-slider" @change="saveStarRailGraphics" /></label>
            <label class="gs-card-item"><span class="gs-lbl">分辨率</span><select v-model.number="starRailGraphicsModel.ResolutionQuality" class="gs-sel-sm" @change="saveStarRailGraphics"><option v-for="n in 6" :key="n-1" :value="n-1">{{ ql(n-1,5) }}</option></select></label>
            <label class="gs-card-item"><span class="gs-lbl">阴影</span><select v-model.number="starRailGraphicsModel.ShadowQuality" class="gs-sel-sm" @change="saveStarRailGraphics"><option v-for="n in 5" :key="n-1" :value="n-1">{{ ql(n-1,4) }}</option></select></label>
            <label class="gs-card-item"><span class="gs-lbl">光照</span><select v-model.number="starRailGraphicsModel.LightQuality" class="gs-sel-sm" @change="saveStarRailGraphics"><option :value="1">低</option><option :value="2">中</option><option :value="3">高</option><option :value="4">最高</option><option :value="5">极致</option></select></label>
            <label class="gs-card-item"><span class="gs-lbl">角色</span><select v-model.number="starRailGraphicsModel.CharacterQuality" class="gs-sel-sm" @change="saveStarRailGraphics"><option :value="2">中</option><option :value="3">高</option><option :value="4">最高</option></select></label>
            <label class="gs-card-item"><span class="gs-lbl">环境</span><select v-model.number="starRailGraphicsModel.EnvDetailQuality" class="gs-sel-sm" @change="saveStarRailGraphics"><option :value="1">最低</option><option :value="2">低</option><option :value="3">中</option><option :value="4">高</option><option :value="5">最高</option></select></label>
            <label class="gs-card-item"><span class="gs-lbl">反射</span><select v-model.number="starRailGraphicsModel.ReflectionQuality" class="gs-sel-sm" @change="saveStarRailGraphics"><option :value="1">最低</option><option :value="2">低</option><option :value="3">中</option><option :value="4">高</option><option :value="5">最高</option></select></label>
            <label class="gs-card-item"><span class="gs-lbl">特效</span><select v-model.number="starRailGraphicsModel.SFXQuality" class="gs-sel-sm" @change="saveStarRailGraphics"><option :value="1">最低</option><option :value="2">低</option><option :value="3">中</option><option :value="4">高</option><option :value="5">最高</option></select></label>
            <label class="gs-card-item"><span class="gs-lbl">爆炸</span><select v-model.number="starRailGraphicsModel.BloomQuality" class="gs-sel-sm" @change="saveStarRailGraphics"><option :value="0">关</option><option :value="1">最低</option><option :value="2">低</option><option :value="3">中</option><option :value="4">高</option><option :value="5">最高</option></select></label>
            <label class="gs-card-item"><span class="gs-lbl">AA</span><select v-model.number="starRailGraphicsModel.AAMode" class="gs-sel-sm" @change="saveStarRailGraphics"><option :value="0">关</option><option :value="1">TAA</option><option :value="2">FXAA</option></select></label>
            <label class="gs-card-item"><span class="gs-lbl">DLSS</span><select v-model.number="starRailGraphicsModel.DlssQuality" class="gs-sel-sm" @change="saveStarRailGraphics"><option :value="0">质量</option><option :value="1">平衡</option><option :value="2">性能</option><option :value="3">超性能</option></select></label>
          </div>
        </section>
        <section v-if="gameId === 'genshin'" class="gs-group">
          <div class="gs-group-title">HDR</div>
          <label class="gs-row"><span class="gs-lbl">HDR</span><input v-model="hdrEnabled" type="checkbox" class="gs-switch" @change="saveHDR" /><i></i></label>
          <div v-if="hdrEnabled" class="gs-hdr">
            <label class="gs-slider-row"><span>最大亮度 <b>{{ hdrMaxLuminance }}</b></span><input v-model.number="hdrMaxLuminance" type="range" min="300" max="2000" step="50" @change="saveHDR" /></label>
            <label class="gs-slider-row"><span>场景白点 <b>{{ hdrScenePaperWhite }}</b></span><input v-model.number="hdrScenePaperWhite" type="range" min="100" max="500" step="10" @change="saveHDR" /></label>
            <label class="gs-slider-row"><span>UI 白点 <b>{{ hdrUiPaperWhite }}</b></span><input v-model.number="hdrUiPaperWhite" type="range" min="150" max="550" step="10" @change="saveHDR" /></label>
          </div>
        </section>
        <section v-if="gameId === 'genshin' || gameId === 'starrail'" class="gs-group">
          <div class="gs-group-title">语音</div>
          <select v-model.number="voiceLanguage" class="gs-select" @change="saveVoiceLanguage">
            <option :value="0">中文</option><option :value="1">英语</option><option :value="2">日语</option><option :value="3">韩语</option>
          </select>
        </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useGameStore } from '../stores/game'

const store = useGameStore()

const gameId = computed(() => store.currentGame?.id || '')
const mihoyoIds = ['genshin', 'starrail', 'zzz', 'honkai3']
const isMiHoYo = computed(() => gameId.value ? mihoyoIds.includes(gameId.value) : false)

const settingsReady = ref(false)
const settingsFound = ref(false)
const resWidth = ref(1920)
const resHeight = ref(1080)
const isFullScreen = ref(true)
const starRailFPS = ref(1)
const starRailGraphicsModel = ref<Record<string, any> | null>(null)
const hdrEnabled = ref(false)
const hdrMaxLuminance = ref(1000)
const hdrScenePaperWhite = ref(300)
const hdrUiPaperWhite = ref(350)
const voiceLanguage = ref(0)
const selectedPreset = ref('custom')
const resolutionPresets = [
  { label: '1280x720 (720p)', width: 1280, height: 720 },
  { label: '1600x900', width: 1600, height: 900 },
  { label: '1920x1080 (1080p)', width: 1920, height: 1080 },
  { label: '2560x1440 (1440p)', width: 2560, height: 1440 },
  { label: '3440x1440 (UW)', width: 3440, height: 1440 },
  { label: '3840x2160 (4K)', width: 3840, height: 2160 },
]

let fetchPromise: Promise<void> | null = null

if (gameId.value && isMiHoYo.value) {
  void fetchSettings()
}

watch(() => store.currentGame?.id, () => {
  settingsReady.value = false; settingsFound.value = false; fetchPromise = null
  if (gameId.value && isMiHoYo.value) { void fetchSettings() }
}, { immediate: true })

async function fetchSettings() {
  if (fetchPromise) return fetchPromise
  fetchPromise = (async () => {
    settingsReady.value = false
    try {
      const settings = await window.api.getGameSettings(gameId.value)
      if (!settings) { settingsFound.value = false; return }
      settingsFound.value = true
      const res = settings.resolution as any
      if (res) {
        resWidth.value = res.width ?? 1920; resHeight.value = res.height ?? 1080; isFullScreen.value = res.isFullScreen ?? true
        syncPreset()
      }
      if (gameId.value === 'starrail') {
        starRailGraphicsModel.value = settings.starRailGraphics ? JSON.parse(JSON.stringify(settings.starRailGraphics)) : null
        starRailFPS.value = (settings.starRailFPS as number) ?? 1
      }
      if (gameId.value === 'genshin') {
        const h = settings.hdr as any
        if (h) { hdrEnabled.value = h.enabled ?? false; hdrMaxLuminance.value = h.maxLuminance ?? 1000; hdrScenePaperWhite.value = h.scenePaperWhite ?? 300; hdrUiPaperWhite.value = h.uiPaperWhite ?? 350 }
      }
      voiceLanguage.value = (settings.voiceLanguage as number) ?? 0
    } finally { settingsReady.value = true }
  })()
  return fetchPromise
}

function syncPreset() {
  const m = resolutionPresets.find(p => p.width === resWidth.value && p.height === resHeight.value)
  selectedPreset.value = m ? m.label : 'custom'
}
function applyPreset() {
  if (selectedPreset.value === 'custom') return
  const p = resolutionPresets.find(p => p.label === selectedPreset.value)
  if (!p) return; resWidth.value = p.width; resHeight.value = p.height; saveResolution()
}
function onResolutionChange() { syncPreset(); saveResolution() }
function ql(val: number, max: number): string {
  const labels = ['关', '最低', '低', '中', '高', '最高', '极致']
  if (val === 0) return labels[0]
  if (max <= 4) return labels[val + 2] || `${val}`
  return labels[val + 1] || `${val}`
}
async function saveResolution() { await window.api.setGameSetting(gameId.value, 'resolution', { width: resWidth.value, height: resHeight.value, isFullScreen: isFullScreen.value }) }
async function saveStarRailFPS() { await window.api.setGameSetting(gameId.value, 'fps', starRailFPS.value) }
async function saveStarRailGraphics() { if (!starRailGraphicsModel.value) return; await window.api.setGameSetting(gameId.value, 'starRailGraphics', starRailGraphicsModel.value) }
async function saveHDR() { await window.api.setGameSetting(gameId.value, 'hdr', { enabled: hdrEnabled.value, maxLuminance: hdrMaxLuminance.value, scenePaperWhite: hdrScenePaperWhite.value, uiPaperWhite: hdrUiPaperWhite.value }) }
async function saveVoiceLanguage() { await window.api.setGameSetting(gameId.value, 'voiceLanguage', voiceLanguage.value) }
</script>

<style scoped>
.graphics-settings-content { }

.gs-empty { padding: 28px 16px; text-align: center; color: var(--text-tertiary); font-size: 12px; }

.gs-body { }
.gs-body::-webkit-scrollbar { width: 4px; }
.gs-body::-webkit-scrollbar-thumb { background: rgba(226,233,221,.15); border-radius: 99px; }

.gs-group { margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid rgba(226,233,221,.06); }
.gs-group:last-child { border-bottom: 0; margin-bottom: 0; padding-bottom: 0; }
.gs-group-title { margin-bottom: 8px; font: 10px Consolas, monospace; color: var(--accent-orange); letter-spacing: 1px; }

.gs-res { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.gs-select {
  min-height: 32px; padding: 0 30px 0 10px; border: 1px solid rgba(226,233,221,.12); border-radius: 6px;
  outline: none; background: rgba(255,255,255,.05); color: var(--text-primary); font-size: 12px;
  cursor: pointer; min-width: 160px; flex: 1;
  appearance: none; -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23d8c27a' stroke-width='1.6' fill='none' stroke-linecap='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 10px center; background-size: 10px;
}
.gs-select:focus { border-color: var(--border-focus); box-shadow: 0 0 0 2px rgba(216,194,122,.12); }
.gs-select option { background: #1c2b2e; color: #e4e5da; }

.gs-res-xy { display: flex; align-items: center; gap: 4px; }
.gs-num { width: 60px; min-height: 30px; padding: 0 6px; border: 1px solid rgba(226,233,221,.1); border-radius: 6px; outline: none; background: rgba(255,255,255,.05); color: var(--text-primary); text-align: center; font-size: 12px; }
.gs-num:focus { border-color: var(--border-focus); }
.gs-res-x { color: var(--text-tertiary); font-size: 13px; }

.gs-fs-toggle { display: flex; align-items: center; cursor: pointer; }
.gs-switch { position: absolute; opacity: 0; pointer-events: none; }
.gs-switch + i { display: block; width: 32px; height: 18px; flex: 0 0 auto; border: 1px solid rgba(226,233,221,.3); border-radius: 999px; background: rgba(255,255,255,.04); cursor: pointer; position: relative; }
.gs-switch + i::after { content: ''; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%; background: #e4e5da; transition: transform .18s, background .18s; }
.gs-switch:checked + i { border-color: var(--accent-cyan); background: rgba(143,183,166,.35); }
.gs-switch:checked + i::after { transform: translateX(14px); background: var(--accent-green-strong); }
.gs-switch.sm + i { width: 26px; height: 16px; }
.gs-switch.sm + i::after { top: 2px; left: 2px; width: 10px; height: 10px; }
.gs-switch.sm:checked + i::after { transform: translateX(10px); }

.gs-fps { display: flex; gap: 6px; }
.gs-opt {
  min-width: 48px; min-height: 30px; display: flex; align-items: center; justify-content: center;
  padding: 0 12px; border: 1px solid rgba(226,233,221,.12); border-radius: 6px;
  background: rgba(255,255,255,.03); color: var(--text-secondary); font-size: 12px; font-weight: 600;
  cursor: pointer; transition: all .12s;
}
.gs-opt input { position: absolute; opacity: 0; pointer-events: none; }
.gs-opt.on { border-color: var(--accent-green); background: rgba(143,183,166,.12); color: var(--accent-green-strong); }

.gs-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.gs-card-item {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  min-height: 34px; padding: 0 10px; border: 1px solid rgba(226,233,221,.06); border-radius: 6px;
  background: rgba(255,255,255,.025); cursor: pointer;
}
.gs-lbl { font-size: 11px; color: var(--text-secondary); white-space: nowrap; }
.gs-val { font-size: 10px; color: var(--text-tertiary); font-family: Consolas, monospace; min-width: 20px; text-align: right; }

.gs-sel-sm {
  min-height: 26px; padding: 0 22px 0 6px; border: 1px solid rgba(226,233,221,.08); border-radius: 4px;
  outline: none; background: rgba(255,255,255,.04); color: var(--text-primary); font-size: 10px;
  cursor: pointer; max-width: 70px;
  appearance: none; -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='5'%3E%3Cpath d='M1 1l3 3 3-3' stroke='%23d8c27a' stroke-width='1.4' fill='none' stroke-linecap='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 6px center; background-size: 8px;
}
.gs-sel-sm:focus { border-color: var(--border-focus); }
.gs-sel-sm option { background: #1c2b2e; color: #e4e5da; }

.gs-slider { width: 56px; accent-color: var(--accent-green); cursor: pointer; height: 14px; }

.gs-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 32px; cursor: pointer; }

.gs-hdr { margin-top: 4px; display: grid; gap: 4px; }
.gs-slider-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--text-secondary); font-size: 11px; }
.gs-slider-row input[type=range] { width: 100px; accent-color: var(--accent-green); height: 14px; }
.gs-slider-row b { color: var(--text-primary); font-family: Consolas, monospace; }
</style>
