import { join } from 'path'
import { pathToFileURL } from 'url'
import { existsSync } from 'fs'
import { app } from 'electron'

const resourcePathCache = new Map<string, string | null>()

const GAME_BACKGROUNDS: Record<string, { icon: string; gradient: string; cssClass: string }> = {
  honkai3:         { icon: '#ff6b35', gradient: 'linear-gradient(135deg, #1a0a00 0%, #2d1810 50%, #0a0a0f 100%)', cssClass: 'honkai3' },
  genshin:         { icon: '#ff8f65', gradient: 'linear-gradient(135deg, #1a1200 0%, #2d2010 50%, #0a0a0f 100%)', cssClass: 'genshin' },
  starrail:        { icon: '#ffcc80', gradient: 'linear-gradient(135deg, #1a1500 0%, #2d2510 50%, #0a0a0f 100%)', cssClass: 'starrail' },
  zzz:             { icon: '#ff9800', gradient: 'linear-gradient(135deg, #1a1000 0%, #2d1a08 50%, #0a0a0f 100%)', cssClass: 'zzz' },
  punishing:       { icon: '#4dd0e1', gradient: 'linear-gradient(135deg, #001a1a 0%, #0d2d2d 50%, #0a0a0f 100%)', cssClass: 'punishing' },
  wutheringwaves:  { icon: '#00bcd4', gradient: 'linear-gradient(135deg, #001a2a 0%, #0d2040 50%, #0a0a0f 100%)', cssClass: 'wutheringwaves' },
  arknights:       { icon: '#69f0ae', gradient: 'linear-gradient(135deg, #001a0a 0%, #0d2d1a 50%, #0a0a0f 100%)', cssClass: 'arknights' },
  endfield:        { icon: '#00c853', gradient: 'linear-gradient(135deg, #0a1a00 0%, #1a2d0a 50%, #0a0a0f 100%)', cssClass: 'endfield' }
}

const ASSET_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.svg']
const VIDEO_EXTENSIONS = ['.mp4', '.webm']

export { GAME_BACKGROUNDS }

function resolveResourcePath(...segments: string[]): string | null {
  const cacheKey = segments.join('\0')
  if (resourcePathCache.has(cacheKey)) return resourcePathCache.get(cacheKey) || null

  const candidates = [
    join(app.getAppPath(), 'resources', ...segments),
    join(process.resourcesPath || '', ...segments),
    join(__dirname, '..', '..', 'resources', ...segments)
  ]
  for (const p of candidates) {
    try {
      if (existsSync(p)) {
        resourcePathCache.set(cacheKey, p)
        return p
      }
    } catch { /* try next */ }
  }
  resourcePathCache.set(cacheKey, null)
  return null
}

function toFileUrl(absolutePath: string): string {
  return pathToFileURL(absolutePath).toString()
}

function resolveResourceDir(...segments: string[]): string | null {
  const p = resolveResourcePath(...segments)
  if (!p) return null
  try { if (existsSync(p)) return p } catch { /* ignore */ }
  return null
}

export function loadCompanyArtImage(gameId: string): string | null {
  const companyDir = resolveResourceDir('companies')
  if (!companyDir) return null
  const ext = ASSET_EXTENSIONS.find(e => existsSync(join(companyDir, `${gameId}${e}`)))
  return ext ? toFileUrl(join(companyDir, `${gameId}${ext}`)) : null
}

export function loadGameIcon(gameId: string): string | null {
  const iconDir = resolveResourceDir('icons')
  if (!iconDir) return null
  const ext = ASSET_EXTENSIONS.find(e => existsSync(join(iconDir, `${gameId}${e}`)))
  if (!ext) return null
  return toFileUrl(join(iconDir, `${gameId}${ext}`))
}

export function loadBackgroundImage(gameId: string, companyId?: string): string | null {
  const bgDir = companyId ? resolveResourceDir('backgrounds', companyId.toLowerCase()) : null
  if (!bgDir) return null
  const ext = ASSET_EXTENSIONS.find(e => existsSync(join(bgDir, gameId + e)))
  return ext ? toFileUrl(join(bgDir, gameId + ext)) : null
}

export function loadBackgroundVideo(gameId: string, companyId?: string): string | null {
  if (!companyId) return null
  const videoDir = resolveResourceDir('backgrounds', companyId.toLowerCase(), 'video')
  if (!videoDir) return null
  const ext = VIDEO_EXTENSIONS.find(e => existsSync(join(videoDir, gameId + e)))
  return ext ? toFileUrl(join(videoDir, gameId + ext)) : null
}

export function buildGameAssets(gameId: string, companyId?: string) {
  const bg = GAME_BACKGROUNDS[gameId]
  if (!bg) return null
  return {
    iconUrl: loadGameIcon(gameId),
    background: bg.gradient,
    backgroundUrl: loadBackgroundImage(gameId, companyId),
    backgroundVideoUrl: loadBackgroundVideo(gameId, companyId),
    companyArtUrl: loadCompanyArtImage(gameId),
    iconColor: bg.icon,
    cssClass: bg.cssClass
  }
}

const gameAssetsCache = new Map<string, ReturnType<typeof buildGameAssets>>()

export function getGameAssetsCached(gameId: string, companyId?: string) {
  if (!gameAssetsCache.has(gameId)) {
    gameAssetsCache.set(gameId, buildGameAssets(gameId, companyId))
  }
  return gameAssetsCache.get(gameId) || null
}

export function clearGameAssetsCache(): void {
  gameAssetsCache.clear()
}

export function clearResourceCache(): void {
  resourcePathCache.clear()
}
