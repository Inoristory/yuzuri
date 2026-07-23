export type BackgroundType = 'auto' | 'video' | 'static' | 'custom'

export interface GameBackgroundConfig {
  customBgFile: string | null
  enableCustomBg: boolean
  bgType: BackgroundType
  bgVolume: number
  lastBgFile: string | null
}

export interface BackgroundFileItem {
  filePath: string
  fileName: string
  fileSize: number
  isVideo: boolean
  creationTime: string
}
