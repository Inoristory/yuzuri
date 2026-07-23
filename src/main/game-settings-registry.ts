import { execFile } from 'child_process'

const REG_KEY_MAP: Record<string, string[]> = {
  genshin: [
    'HKCU\\Software\\miHoYo\\原神',
    'HKCU\\Software\\miHoYo\\Genshin Impact',
    'HKCU\\Software\\Cognosphere\\Genshin Impact'
  ],
  starrail: [
    'HKCU\\Software\\miHoYo\\崩坏：星穹铁道',
    'HKCU\\Software\\Cognosphere\\Star Rail'
  ],
  zzz: [
    'HKCU\\Software\\miHoYo\\绝区零',
    'HKCU\\Software\\Cognosphere\\ZenlessZoneZero'
  ],
  honkai3: [
    'HKCU\\Software\\miHoYo\\崩坏3',
    'HKCU\\Software\\miHoYo\\Honkai Impact 3rd'
  ]
}

const RESOLUTION_WIDTH = 'Screenmanager Resolution Width_h182942802'
const RESOLUTION_HEIGHT = 'Screenmanager Resolution Height_h2627697771'
const FULLSCREEN_MODE = 'Screenmanager Is Fullscreen mode_h3981298716'
const FULLSCREEN_MODE_V2 = 'Screenmanager Fullscreen mode_h3630240806'
const GRAPHICS_QUALITY = 'GraphicsSettings_GraphicsQuality_h523255858'
const GRAPHICS_MODEL = 'GraphicsSettings_Model_h2986158309'
const PC_RESOLUTION = 'GraphicsSettings_PCResolution_h431323223'
const GENERAL_DATA = 'GENERAL_DATA_h2389025596'
const GENERAL_DATA_V2_SCREEN = 'GENERAL_DATA_V2_ScreenSettingData_h1916288658'
const WINDOWS_HDR_ON = 'WINDOWS_HDR_ON_h3132281285'
const AUDIO_LANGUAGE = 'LanguageSettings_LocalAudioLanguage_h882585060'

let keyCache: Record<string, string | null> = {}

function execPowershell(script: string): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('powershell', [
      '-NoProfile', '-NonInteractive', '-Command', script
    ], { timeout: 10000, windowsHide: true }, (error, stdout) => {
      if (error) {
        reject(error)
      } else {
        resolve(stdout.replace(/\r?\n$/, ''))
      }
    })
  })
}

export function clearKeyCache(): void {
  keyCache = {}
}

function isMiHoYoGame(gameId: string): boolean {
  return gameId in REG_KEY_MAP
}

export async function findSettingsRegistryKey(gameId: string): Promise<string | null> {
  if (keyCache[gameId] !== undefined) return keyCache[gameId]
  const candidates = REG_KEY_MAP[gameId]
  if (!candidates) return null
  for (const key of candidates) {
    try {
      const script = `Test-Path 'Registry::${key}'`
      const result = await execPowershell(script)
      if (result === 'True') {
        keyCache[gameId] = key
        return key
      }
    } catch { }
  }
  keyCache[gameId] = null
  return null
}

async function readDWord(key: string, name: string): Promise<number | null> {
  try {
    const script = `try { (Get-ItemProperty -Path 'Registry::${key}' -Name '${name}' -ErrorAction Stop).'${name}' } catch { exit 1 }`
    const result = await execPowershell(script)
    const n = Number(result)
    return Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}

async function writeDWord(key: string, name: string, value: number): Promise<void> {
  const script = `Set-ItemProperty -Path 'Registry::${key}' -Name '${name}' -Value ${value} -Type DWord`
  await execPowershell(script)
}

async function readBinaryAsString(key: string, name: string): Promise<string | null> {
  try {
    const script = `try { $bytes = (Get-ItemProperty -Path 'Registry::${key}' -Name '${name}' -ErrorAction Stop).'${name}'; if ($bytes) { [System.Text.Encoding]::UTF8.GetString($bytes).TrimEnd("\\0") } else { exit 1 } } catch { exit 1 }`
    const result = await execPowershell(script)
    return result || null
  } catch {
    return null
  }
}

async function writeBinaryFromString(key: string, name: string, str: string): Promise<void> {
  const jsonBytes = Buffer.from(str + '\0', 'utf-8')
  const base64 = jsonBytes.toString('base64')
  const script = `$bytes = [System.Convert]::FromBase64String('${base64}'); Set-ItemProperty -Path 'Registry::${key}' -Name '${name}' -Value $bytes -Type Binary`
  await execPowershell(script)
}

export async function getResolutionSettings(gameId: string): Promise<{
  width: number | null
  height: number | null
  isFullScreen: boolean | null
} | null> {
  const key = await findSettingsRegistryKey(gameId)
  if (!key) return null

  const width = await readDWord(key, RESOLUTION_WIDTH)
  const height = await readDWord(key, RESOLUTION_HEIGHT)

  if (width === null || height === null) {
    if (gameId === 'starrail') {
      const pcRes = await readBinaryAsString(key, PC_RESOLUTION)
      if (pcRes) {
        try {
          const parsed = JSON.parse(pcRes)
          return {
            width: parsed.width ?? null,
            height: parsed.height ?? null,
            isFullScreen: parsed.isFullScreen ?? null
          }
        } catch { }
      }
    }
    if (gameId === 'honkai3') {
      const screenData = await readBinaryAsString(key, GENERAL_DATA_V2_SCREEN)
      if (screenData) {
        try {
          const parsed = JSON.parse(screenData)
          return {
            width: parsed.width ?? null,
            height: parsed.height ?? null,
            isFullScreen: parsed.isFullScreen ?? null
          }
        } catch { }
      }
    }
    return null
  }

  let isFullScreen: boolean | null = null
  if (gameId === 'genshin' || gameId === 'honkai3') {
    const mode = await readDWord(key, FULLSCREEN_MODE)
    if (mode !== null) isFullScreen = mode !== 0
  } else {
    const mode = await readDWord(key, FULLSCREEN_MODE_V2)
    if (mode !== null) isFullScreen = mode !== 3
  }

  return { width, height, isFullScreen }
}

export async function setResolutionSettings(gameId: string, width: number, height: number, isFullScreen: boolean): Promise<boolean> {
  const key = await findSettingsRegistryKey(gameId)
  if (!key) return false
  try {
    await writeDWord(key, RESOLUTION_WIDTH, width)
    await writeDWord(key, RESOLUTION_HEIGHT, height)
    if (gameId === 'starrail' || gameId === 'zzz') {
      await writeDWord(key, FULLSCREEN_MODE_V2, isFullScreen ? 1 : 3)
    } else {
      await writeDWord(key, FULLSCREEN_MODE, isFullScreen ? 1 : 0)
    }
    if (gameId === 'starrail') {
      const pcRes = JSON.stringify({ width, height, isFullScreen })
      await writeBinaryFromString(key, PC_RESOLUTION, pcRes)
    }
    if (gameId === 'honkai3') {
      const screenData = JSON.stringify({ width, height, isFullScreen })
      await writeBinaryFromString(key, GENERAL_DATA_V2_SCREEN, screenData)
    }
    return true
  } catch {
    return false
  }
}

export async function getStarRailGraphicsModel(gameId: string): Promise<Record<string, unknown> | null> {
  if (gameId !== 'starrail') return null
  const key = await findSettingsRegistryKey(gameId)
  if (!key) return null
  const data = await readBinaryAsString(key, GRAPHICS_MODEL)
  if (!data) return null
  try {
    return JSON.parse(data)
  } catch {
    return null
  }
}

export async function setStarRailGraphicsModel(gameId: string, model: Record<string, unknown>): Promise<boolean> {
  if (gameId !== 'starrail') return false
  const key = await findSettingsRegistryKey(gameId)
  if (!key) return false
  try {
    await writeDWord(key, GRAPHICS_QUALITY, 0)
    await writeBinaryFromString(key, GRAPHICS_MODEL, JSON.stringify(model))
    return true
  } catch {
    return false
  }
}

export async function getStarRailFPS(gameId: string): Promise<number | null> {
  if (gameId !== 'starrail') return null
  const model = await getStarRailGraphicsModel(gameId)
  if (!model) return null
  const fps = model.FPS as number
  if (fps === 30) return 0
  if (fps === 120) return 2
  return 1
}

export async function setStarRailFPS(gameId: string, fpsIndex: number): Promise<boolean> {
  if (gameId !== 'starrail') return false
  const fps = fpsIndex === 0 ? 30 : fpsIndex === 2 ? 120 : 60
  const key = await findSettingsRegistryKey(gameId)
  if (!key) return false
  try {
    let model: Record<string, unknown> | null = await getStarRailGraphicsModel(gameId)
    if (!model) {
      model = {
        FPS: fps, EnableVSync: false, RenderScale: 1.0, ResolutionQuality: 3,
        ShadowQuality: 3, LightQuality: 3, CharacterQuality: 3, EnvDetailQuality: 3,
        ReflectionQuality: 3, SFXQuality: 3, BloomQuality: 3, AAMode: 1,
        EnableMetalFXSU: false, EnableHalfResTransparent: false, EnableSelfShadow: 1, DlssQuality: 0
      }
    } else {
      model.FPS = fps
    }
    await writeDWord(key, GRAPHICS_QUALITY, 0)
    await writeBinaryFromString(key, GRAPHICS_MODEL, JSON.stringify(model))
    return true
  } catch {
    return false
  }
}

export async function getGenshinHDR(gameId: string): Promise<{
  enabled: boolean | null
  maxLuminance: number | null
  scenePaperWhite: number | null
  uiPaperWhite: number | null
} | null> {
  if (gameId !== 'genshin') return null
  const key = await findSettingsRegistryKey(gameId)
  if (!key) return null
  const hdrOn = await readDWord(key, WINDOWS_HDR_ON)
  const data = await readBinaryAsString(key, GENERAL_DATA)
  let maxLum: number | null = 1000
  let scene: number | null = 300
  let ui: number | null = 350
  if (data) {
    try {
      const parsed = JSON.parse(data)
      maxLum = parsed.maxLuminosity ?? 1000
      scene = parsed.scenePaperWhite ?? 300
      ui = parsed.uiPaperWhite ?? 350
    } catch { }
  }
  return {
    enabled: hdrOn !== null ? hdrOn !== 0 : null,
    maxLuminance: maxLum,
    scenePaperWhite: scene,
    uiPaperWhite: ui
  }
}

export async function setGenshinHDR(gameId: string, enabled: boolean, maxLuminance: number, scenePaperWhite: number, uiPaperWhite: number): Promise<boolean> {
  if (gameId !== 'genshin') return false
  const key = await findSettingsRegistryKey(gameId)
  if (!key) return false
  try {
    await writeDWord(key, WINDOWS_HDR_ON, enabled ? 1 : 0)
    const data = await readBinaryAsString(key, GENERAL_DATA)
    let node: Record<string, unknown> = {}
    if (data) {
      try { node = JSON.parse(data) } catch { }
    }
    node.maxLuminosity = Math.round(Math.max(300, Math.min(2000, maxLuminance)))
    node.scenePaperWhite = Math.round(Math.max(100, Math.min(500, scenePaperWhite)))
    node.uiPaperWhite = Math.round(Math.max(150, Math.min(550, uiPaperWhite)))
    await writeBinaryFromString(key, GENERAL_DATA, JSON.stringify(node))
    return true
  } catch {
    return false
  }
}

export async function getVoiceLanguage(gameId: string): Promise<number | null> {
  const key = await findSettingsRegistryKey(gameId)
  if (!key) return null
  if (gameId === 'genshin') {
    const data = await readBinaryAsString(key, GENERAL_DATA)
    if (data) {
      try {
        const parsed = JSON.parse(data)
        return parsed.deviceVoiceLanguageType ?? null
      } catch { }
    }
    return null
  }
  if (gameId === 'starrail') {
    const lang = await readBinaryAsString(key, AUDIO_LANGUAGE)
    if (lang === null) return null
    const map: Record<string, number> = { cn: 0, en: 1, jp: 2, kr: 3 }
    return map[lang.trim()] ?? null
  }
  return null
}

export async function setVoiceLanguage(gameId: string, lang: number): Promise<boolean> {
  const key = await findSettingsRegistryKey(gameId)
  if (!key) return false
  try {
    if (gameId === 'genshin') {
      const data = await readBinaryAsString(key, GENERAL_DATA)
      let node: Record<string, unknown> = {}
      if (data) {
        try { node = JSON.parse(data) } catch { }
      }
      node.deviceVoiceLanguageType = lang
      await writeBinaryFromString(key, GENERAL_DATA, JSON.stringify(node))
      return true
    }
    if (gameId === 'starrail') {
      const map: Record<number, string> = { 0: 'cn', 1: 'en', 2: 'jp', 3: 'kr' }
      const str = map[lang]
      if (!str) return false
      await writeBinaryFromString(key, AUDIO_LANGUAGE, str)
      return true
    }
    return false
  } catch {
    return false
  }
}

export async function getAllGameSettings(gameId: string): Promise<Record<string, unknown> | null> {
  if (!isMiHoYoGame(gameId)) return null
  const settings: Record<string, unknown> = {}
  settings.resolution = await getResolutionSettings(gameId)
  if (gameId === 'starrail') {
    settings.starRailGraphics = await getStarRailGraphicsModel(gameId)
    settings.starRailFPS = await getStarRailFPS(gameId)
  }
  if (gameId === 'genshin') {
    settings.hdr = await getGenshinHDR(gameId)
  }
  settings.voiceLanguage = await getVoiceLanguage(gameId)
  return settings
}
