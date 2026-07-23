export interface ResolutionSettings {
  width: number
  height: number
  isFullScreen: boolean
}

export interface StarRailGraphicsModel {
  FPS: number
  EnableVSync: boolean
  RenderScale: number
  ResolutionQuality: number
  ShadowQuality: number
  LightQuality: number
  CharacterQuality: number
  EnvDetailQuality: number
  ReflectionQuality: number
  SFXQuality: number
  BloomQuality: number
  AAMode: number
  EnableMetalFXSU: boolean
  EnableHalfResTransparent: boolean
  EnableSelfShadow: number
  DlssQuality: number
}

export interface GenshinHDRSettings {
  enabled: boolean
  maxLuminance: number
  scenePaperWhite: number
  uiPaperWhite: number
}

export interface AllGameSettings {
  resolution: ResolutionSettings | null
  starRailGraphics: StarRailGraphicsModel | null
  starRailGraphicsQuality: number | null
  hdr: GenshinHDRSettings | null
  voiceLanguage: number | null
}
