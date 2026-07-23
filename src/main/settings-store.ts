import { dirname, join } from 'path'
import { copyFile, mkdir, readFile, rename, unlink, writeFile } from 'fs/promises'
import { readFileSync } from 'fs'

export interface LaunchOptionsSettings {
  popupWindow: boolean
  useD3d12: boolean
}

export interface LaunchPresetSettings {
  args: string
  options: LaunchOptionsSettings
}

export interface GameBackgroundSettings {
  customBgFile: string | null
  enableCustomBg: boolean
  bgType: 'auto' | 'video' | 'static' | 'custom'
  bgVolume: number
  lastBgFile: string | null
}

export interface PersistedSettings {
  customPaths?: Record<string, string | null>
  launchArgs?: Record<string, string>
  launchOptions?: Record<string, LaunchOptionsSettings>
  launchPresets?: Record<string, Record<string, LaunchPresetSettings>>
  activePresets?: Record<string, string>
  recentGames?: string[]
  lastCompanyId?: string | null
  lastGameId?: string | null
  closeToTray?: boolean
  hideAfterLaunch?: boolean
  launchOnStartup?: boolean
  useDynamicBackgrounds?: boolean
  downloadPath?: string | null
  screenshotPath?: string | null
  autoVerifyDownloads?: boolean
  downloadSpeedLimit?: number
  screenshotFormat?: string
  autoScreenshot?: boolean
  backgroundConfigs?: Record<string, GameBackgroundSettings>
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function readStringMap(value: unknown, allowNull = false): Record<string, string | null> | undefined {
  if (!isRecord(value)) return undefined
  const result: Record<string, string | null> = {}
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === 'string') result[key] = entry
    else if (allowNull && entry === null) result[key] = null
  }
  return result
}

function readOptions(value: unknown): LaunchOptionsSettings | null {
  if (!isRecord(value)) return null
  return {
    popupWindow: value.popupWindow === true,
    useD3d12: value.useD3d12 === true
  }
}

function normalizeSettings(value: unknown): PersistedSettings {
  if (!isRecord(value)) return {}

  const settings: PersistedSettings = {}
  const customPaths = readStringMap(value.customPaths, true)
  const launchArgs = readStringMap(value.launchArgs)
  if (customPaths) settings.customPaths = customPaths
  if (launchArgs) settings.launchArgs = launchArgs as Record<string, string>

  if (isRecord(value.launchOptions)) {
    const options: Record<string, LaunchOptionsSettings> = {}
    for (const [gameId, rawOptions] of Object.entries(value.launchOptions)) {
      const parsed = readOptions(rawOptions)
      if (parsed) options[gameId] = parsed
    }
    settings.launchOptions = options
  }

  if (isRecord(value.launchPresets)) {
    const presets: Record<string, Record<string, LaunchPresetSettings>> = {}
    for (const [gameId, rawPresets] of Object.entries(value.launchPresets)) {
      if (!isRecord(rawPresets)) continue
      const gamePresets: Record<string, LaunchPresetSettings> = {}
      for (const [name, rawPreset] of Object.entries(rawPresets)) {
        if (!isRecord(rawPreset) || typeof rawPreset.args !== 'string') continue
        const options = readOptions(rawPreset.options)
        if (options) gamePresets[name] = { args: rawPreset.args, options }
      }
      presets[gameId] = gamePresets
    }
    settings.launchPresets = presets
  }

  if (isRecord(value.activePresets)) {
    settings.activePresets = Object.fromEntries(
      Object.entries(value.activePresets).filter(([, entry]) => typeof entry === 'string')
    ) as Record<string, string>
  }
  if (Array.isArray(value.recentGames)) {
    settings.recentGames = value.recentGames.filter((entry): entry is string => typeof entry === 'string')
  }

  for (const key of ['closeToTray', 'hideAfterLaunch', 'launchOnStartup', 'useDynamicBackgrounds', 'autoVerifyDownloads'] as const) {
    if (typeof value[key] === 'boolean') settings[key] = value[key]
  }
  for (const key of ['downloadPath', 'screenshotPath'] as const) {
    const path = value[key]
    if (path === null || (typeof path === 'string' && path.trim())) settings[key] = path === null ? null : path.trim()
  }
  if (typeof value.downloadSpeedLimit === 'number' && Number.isFinite(value.downloadSpeedLimit)) {
    settings.downloadSpeedLimit = Math.max(0, Math.floor(value.downloadSpeedLimit))
  }
  if (typeof value.screenshotFormat === 'string' && ['png', 'avif', 'jpeg'].includes(value.screenshotFormat)) {
    settings.screenshotFormat = value.screenshotFormat
  }
  if (typeof value.autoScreenshot === 'boolean') {
    settings.autoScreenshot = value.autoScreenshot
  }
  for (const key of ['lastCompanyId', 'lastGameId'] as const) {
    const entry = value[key]
    if (typeof entry === 'string' || entry === null) settings[key] = entry as string | null
  }

  if (isRecord(value.backgroundConfigs)) {
    const configs: Record<string, GameBackgroundSettings> = {}
    for (const [gameId, raw] of Object.entries(value.backgroundConfigs)) {
      if (!isRecord(raw)) continue
      const bg: GameBackgroundSettings = {
        customBgFile: typeof raw.customBgFile === 'string' ? raw.customBgFile : null,
        enableCustomBg: raw.enableCustomBg === true,
        bgType: ['auto', 'video', 'static', 'custom'].includes(raw.bgType as string) ? raw.bgType as GameBackgroundSettings['bgType'] : 'auto',
        bgVolume: typeof raw.bgVolume === 'number' ? Math.max(0, Math.min(100, Math.floor(raw.bgVolume))) : 0,
        lastBgFile: typeof raw.lastBgFile === 'string' ? raw.lastBgFile : null,
      }
      configs[gameId] = bg
    }
    settings.backgroundConfigs = configs
  }

  return settings
}

export class SettingsStore {
  private cached: PersistedSettings | null = null
  private loaded = false
  private writeQueue: Promise<void> = Promise.resolve()

  constructor(private readonly getUserDataPath: () => string) {}

  read(): PersistedSettings {
    if (this.loaded) return this.cached || {}

    const settings = this.readFromDisk()
    this.cached = settings
    this.loaded = true
    return settings
  }

  loadRaw(): string {
    for (const path of [this.settingsPath, this.backupPath]) {
      try {
        return readFileSync(path, 'utf-8')
      } catch {
        // Try the backup when the primary settings file is unavailable or invalid.
      }
    }
    return '{}'
  }

  async save(serialized: string): Promise<PersistedSettings> {
    const settings = normalizeSettings(JSON.parse(serialized))
    const normalized = JSON.stringify(settings)
    const write = this.writeQueue.then(() => this.writeAtomically(normalized))
    this.writeQueue = write.catch(() => undefined)
    await write
    this.cached = settings
    this.loaded = true
    return settings
  }

  private get settingsPath(): string {
    return join(this.getUserDataPath(), 'settings.json')
  }

  private get tempPath(): string {
    return `${this.settingsPath}.tmp`
  }

  private get backupPath(): string {
    return `${this.settingsPath}.bak`
  }

  loadNormalized(): PersistedSettings {
    try {
      return normalizeSettings(JSON.parse(this.loadRaw()))
    } catch {
      return {}
    }
  }

  private readFromDisk(): PersistedSettings {
    return this.loadNormalized()
  }

  private async writeAtomically(serialized: string): Promise<void> {
    await mkdir(dirname(this.settingsPath), { recursive: true })
    await writeFile(this.tempPath, serialized, 'utf-8')

    try {
      const previous = await readFile(this.settingsPath, 'utf-8')
      normalizeSettings(JSON.parse(previous))
      await copyFile(this.settingsPath, this.backupPath)
    } catch {
      // Keep the most recent valid backup intact.
    }

    try {
      await rename(this.tempPath, this.settingsPath)
    } catch {
      // Windows can reject replacement when the destination already exists.
      await unlink(this.settingsPath).catch(() => undefined)
      await rename(this.tempPath, this.settingsPath)
    }
  }
}

