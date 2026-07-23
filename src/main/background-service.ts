import { app, dialog } from 'electron'
import { join, extname } from 'path'
import { pathToFileURL } from 'url'
import { existsSync, mkdirSync, copyFileSync, unlinkSync, readdirSync, statSync } from 'fs'
import type { BackgroundFileItem } from '../renderer/src/types/background'

const VIDEO_EXTS = ['.mp4', '.mkv', '.webm']
const IMAGE_EXTS = ['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.avif']

function getBgCacheDir(): string {
  const dir = join(app.getPath('userData'), 'bg')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

function isVideoFile(filename: string): boolean {
  return VIDEO_EXTS.includes(extname(filename).toLowerCase())
}

function isValidBgFile(filename: string): boolean {
  const ext = extname(filename).toLowerCase()
  return VIDEO_EXTS.includes(ext) || IMAGE_EXTS.includes(ext)
}

export function listBackgroundFiles(): BackgroundFileItem[] {
  const dir = getBgCacheDir()
  try {
    return readdirSync(dir)
      .filter(f => isValidBgFile(f))
      .map(f => {
        const p = join(dir, f)
        const s = statSync(p)
        return {
          filePath: p,
          fileName: f,
          fileSize: s.size,
          isVideo: isVideoFile(f),
          creationTime: s.birthtime.toISOString(),
        }
      })
      .sort((a, b) => b.creationTime.localeCompare(a.creationTime))
  } catch {
    return []
  }
}

export function deleteBackgroundFile(filename: string): boolean {
  const dir = getBgCacheDir()
  const p = join(dir, filename)
  try {
    if (existsSync(p)) { unlinkSync(p); return true }
    return false
  } catch { return false }
}

export function importBackgroundFile(sourcePath: string): { fileName: string; filePath: string } | null {
  if (!existsSync(sourcePath)) return null
  const name = extname(sourcePath) ? `custom_${Date.now()}${extname(sourcePath)}` : `custom_${Date.now()}`
  const dest = join(getBgCacheDir(), name)
  try {
    copyFileSync(sourcePath, dest)
    return { fileName: name, filePath: dest }
  } catch { return null }
}

export async function openAndImportBgFile(): Promise<{ fileName: string; filePath: string } | null> {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [
      { name: '图片和视频', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'avif', 'mp4', 'mkv', 'webm'] },
      { name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'avif'] },
      { name: '视频', extensions: ['mp4', 'mkv', 'webm'] },
    ],
  })
  if (result.canceled || !result.filePaths.length) return null
  return importBackgroundFile(result.filePaths[0])
}

export function getBackgroundFileUrl(filename: string): string | null {
  const p = join(getBgCacheDir(), filename)
  if (!existsSync(p)) return null
  return pathToFileURL(p).toString()
}
