export interface GameInfo {
  id: string
  name: string
  nameEn?: string
  company: string
  exePath: string | null
  iconPath: string | null
  detectedVia: 'registry' | 'scan' | 'custom' | null
  server: string | null
  version: string | null
}

export interface Company {
  id: string
  name: string
  nameEn: string
  games: GameInfo[]
}

export interface LaunchOptions {
  popupWindow: boolean
  useD3d12: boolean
}

export interface LaunchPreset {
  args: string
  options: LaunchOptions
}

export interface GameAssets {
  iconUrl: string | null
  background: string
  backgroundUrl: string | null
  backgroundVideoUrl: string | null
  companyArtUrl: string | null
  iconColor: string
  cssClass: string
}
