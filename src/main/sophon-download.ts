import { decompress } from 'fzstd'
import { createHash } from 'crypto'
import { openSync, writeSync, closeSync } from 'fs'
import { mkdir, rename, unlink } from 'fs/promises'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'path'
import * as protobuf from 'protobufjs'
import * as https from 'https'
import { logger } from './logger'
import { GAME_META, LAUNCHER_IDS, DOWNLOAD_CONCURRENCY, SPEED_TRACKER_WINDOW_MS, PROGRESS_REPORT_THROTTLE_MS } from '../shared/constants'

const PROTO_DEF = 'syntax = "proto3";\npackage Starward.RPC.GameInstall;\nmessage SophonChunkManifest { repeated SophonChunkFile chuncks = 1; }\nmessage SophonChunkFile { string file = 1; repeated SophonChunk chunks = 2; bool is_folder = 3; int64 size = 4; string md5 = 5; }\nmessage SophonChunk { string id = 1; string uncompressed_md5 = 2; int64 offset = 3; int64 compressed_size = 4; int64 uncompressed_size = 5; int64 unknown = 6; string compressed_md5 = 7; }'

interface GameBranch {
  game: { id: string; biz: string }
  main: {
    package_id: string
    branch: string
    password: string
    tag: string
    diff_tags: string[]
    categories: { category_id: string; matching_field: string; type: string; scenarios: string[] }[]
  }
  pre_download?: any
}

interface ChunkBuildManifest {
  category_id: string
  matching_field: string
  manifest: { id: string; checksum: string; compressed_size: string; uncompressed_size: string }
  chunk_download: { url_prefix: string; url_suffix: string }
  manifest_download: { url_prefix: string; url_suffix: string }
  stats: { compressed_size: string; uncompressed_size: string; file_count: string; chunk_count: string }
}

interface ChunkBuild {
  build_id: string
  tag: string
  manifests: ChunkBuildManifest[]
}

interface SophonChunk {
  id: string
  offset: number
  compressedSize: number
  uncompressedSize: number
  compressedMd5: string
  uncompressedMd5: string
}

interface SophonFile {
  file: string
  size: number
  md5: string
  chunks: SophonChunk[]
}

export interface DownloadProgress {
  phase: 'download' | 'done'
  totalBytes: number
  downloadedBytes: number
  speed: number
  filesCompleted: number
  totalFiles: number
}

let ProtoRoot: protobuf.Root | null = null

function getProtoRoot(): protobuf.Root {
  if (!ProtoRoot) {
    ProtoRoot = protobuf.parse(PROTO_DEF).root
  }
  return ProtoRoot
}

function httpGet(url: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Starward.RPC/1.0' } }, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const redirect = new URL(res.headers.location, url)
        httpGet(redirect.href).then(resolve, reject)
        return
      }
      if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
        reject(new Error(`HTTP ${res.statusCode}`))
        return
      }
      const chunks: Buffer[] = []
      res.on('data', (c: Buffer) => chunks.push(c))
      res.on('end', () => resolve(Buffer.concat(chunks)))
    }).on('error', reject)
  })
}

function apiUrlForServer(server: string | null): string {
  return server === 'global' ? 'https://sg-hyp-api.hoyoverse.com' : 'https://hyp-api.mihoyo.com'
}

function downloaderApi(server: string | null): string {
  return server === 'global'
    ? 'https://sg-downloader-api.hoyoverse.com/downloader/sophon_chunk/api/getBuild'
    : 'https://downloader-api.mihoyo.com/downloader/sophon_chunk/api/getBuild'
}

function launcherId(gameId: string, server: string | null): string {
  if (server === 'bilibili') {
    const map: Record<string, string> = {
      genshin: 'umfgRO5gh5',
      starrail: '6P5gHMNyK3',
      zzz: 'xV0f4r1GT0',
    }
    return map[gameId] || LAUNCHER_IDS.cn
  }
  return server === 'global' ? LAUNCHER_IDS.global : LAUNCHER_IDS.cn
}

function gameRemoteId(gameId: string, server: string | null): string {
  const meta = GAME_META[gameId]
  if (!meta) throw new Error(`Unknown game: ${gameId}`)
  if (server === 'global') return meta.global
  if (server === 'bilibili') return meta.bilibili || meta.cn
  return meta.cn
}

export class SophonDownloader {
  private gameId: string
  private server: string | null
  private targetDir: string
  private audioLang: string[]
  private branch: GameBranch | null = null
  private chunkBuild: ChunkBuild | null = null
  private concurrency = DOWNLOAD_CONCURRENCY
  private speedLimitBytesPerSecond = 0
  private verifyFiles = true
  private throttleWindowStartedAt = Date.now()
  private throttleWindowBytes = 0
  private _paused = false
  private _resumeWaiters: (() => void)[] = []
  private _cancelled = false

  constructor(gameId: string, server: string | null, targetDir: string, audioLang: string[] = [], options: { speedLimitBytesPerSecond?: number; verifyFiles?: boolean } = {}) {
    this.gameId = gameId
    this.server = server
    this.targetDir = targetDir
    this.audioLang = audioLang
    this.speedLimitBytesPerSecond = Number.isFinite(options.speedLimitBytesPerSecond) ? Math.max(0, options.speedLimitBytesPerSecond || 0) : 0
    this.verifyFiles = options.verifyFiles !== false
  }

  get isPaused(): boolean { return this._paused }
  get isCancelled(): boolean { return this._cancelled }

  pause() {
    this._paused = true
    logger.info('sophon', 'Download paused')
  }

  resume() {
    this._paused = false
    const waiters = this._resumeWaiters.splice(0)
    for (const w of waiters) w()
    logger.info('sophon', 'Download resumed')
  }

  cancel() {
    this._cancelled = true
    this.resume()
  }

  private async waitForResume() {
    if (!this._paused && !this._cancelled) return
    if (this._cancelled) throw new Error('Download cancelled')
    return new Promise<void>(resolve => {
      this._resumeWaiters.push(resolve)
    })
  }

  async fetchBranches(): Promise<GameBranch> {
    const apiHost = apiUrlForServer(this.server)
    const launcher = launcherId(this.gameId, this.server)
    const gameId = gameRemoteId(this.gameId, this.server)
    const url = `${apiHost}/hyp/hyp-connect/api/getGameBranches?launcher_id=${launcher}&language=zh-cn&game_ids[]=${gameId}`
    logger.debug('sophon', `Fetching game branches: ${url}`)
    const buf = await httpGet(url)
    const data = JSON.parse(buf.toString())
    if (data.retcode !== 0) throw new Error(`getGameBranches error: ${data.message}`)
    const branches: GameBranch[] = data.data?.game_branches
    if (!branches?.length) throw new Error('No game branches found')
    this.branch = branches[0]
    logger.info('sophon', `Game branch: ${this.branch.main.tag}, package: ${this.branch.main.package_id}`)
    return this.branch
  }

  async fetchChunkBuild(): Promise<ChunkBuild> {
    if (!this.branch) throw new Error('Must fetch branches first')
    const api = downloaderApi(this.server)
    const { package_id, branch, password } = this.branch.main
    const url = `${api}?branch=${branch}&package_id=${package_id}&password=${password}`
    logger.debug('sophon', `Fetching chunk build: ${url}`)
    const buf = await httpGet(url)
    const data = JSON.parse(buf.toString())
    if (data.retcode !== 0) throw new Error(`getBuild error: ${data.message}`)
    this.chunkBuild = data.data
    logger.info('sophon', `Chunk build: ${this.chunkBuild.tag}, manifests: ${this.chunkBuild.manifests.length}`)
    return this.chunkBuild
  }

  async downloadAndParseManifest(manifest: ChunkBuildManifest): Promise<SophonFile[]> {
    const dl = manifest.manifest_download
    const id = manifest.manifest.id
    const url = `${dl.url_prefix}/${id}`
    logger.debug('sophon', `Downloading manifest: ${url}`)
    const compressed = await httpGet(url)
    const decompressed = decompress(compressed)

    const root = getProtoRoot()
    const SophonChunkManifest = root.lookupType('SophonChunkManifest')
    const message = SophonChunkManifest.decode(new Uint8Array(decompressed))
    const obj: any = SophonChunkManifest.toObject(message, { defaults: true, longs: Number })

    const files: SophonFile[] = (obj.chuncks || [])
      .filter((f: any) => !f.is_folder)
      .map((f: any) => ({
        file: f.file,
        size: Number(f.size),
        md5: f.md5 || '',
        chunks: (f.chunks || []).map((c: any) => ({
          id: c.id,
          offset: Number(c.offset),
          compressedSize: Number(c.compressedSize),
          uncompressedSize: Number(c.uncompressedSize),
          compressedMd5: c.compressedMd5 || '',
          uncompressedMd5: c.uncompressedMd5 || '',
        })),
      }))

    return files
  }

  private async throttle(bytes: number): Promise<void> {
    if (this.speedLimitBytesPerSecond <= 0 || bytes <= 0) return
    const now = Date.now()
    if (now - this.throttleWindowStartedAt >= 1000) {
      this.throttleWindowStartedAt = now
      this.throttleWindowBytes = 0
    }
    this.throttleWindowBytes += bytes
    const expectedElapsed = (this.throttleWindowBytes / this.speedLimitBytesPerSecond) * 1000
    const actualElapsed = Date.now() - this.throttleWindowStartedAt
    const waitMs = Math.ceil(expectedElapsed - actualElapsed)
    if (waitMs > 0) await new Promise(resolve => setTimeout(resolve, waitMs))
  }
  async assembleFile(file: SophonFile, installDir: string, chunkUrlPrefix: string, onChunkDownloaded?: (bytes: number) => void): Promise<void> {
    const installRoot = resolve(installDir)
    const fullPath = resolve(installRoot, file.file)
    const relativePath = relative(installRoot, fullPath)
    if (!relativePath || relativePath === '..' || relativePath.startsWith('..' + sep) || isAbsolute(relativePath)) {
      throw new Error('Unsafe manifest path from remote manifest')
    }
    const tmpPath = fullPath + '_tmp'
    await mkdir(dirname(fullPath), { recursive: true })

    const fd = openSync(tmpPath, 'w')

    try {
      for (const chunk of file.chunks) {
        await this.waitForResume()
        if (this._cancelled) throw new Error('Download cancelled')

        const url = `${chunkUrlPrefix}/${chunk.id}`
        const compressed = await httpGet(url)
        await this.throttle(compressed.length)
        if (compressed.length !== chunk.compressedSize) {
          logger.warn('sophon', `  Chunk ${chunk.id}: expected ${chunk.compressedSize} bytes, got ${compressed.length}`)
        }
        const data = decompress(compressed)
        const buf = Buffer.from(data)
        writeSync(fd, buf, 0, buf.length, chunk.offset)
        onChunkDownloaded?.(chunk.compressedSize)
      }
    } finally {
      closeSync(fd)
    }

    if (file.md5 && this.verifyFiles) {
      const hash = createHash('md5')
      const fs = await import('fs')
      const stream = fs.createReadStream(tmpPath)
      for await (const chunk of stream) {
        hash.update(chunk as Buffer)
      }
      const actual = hash.digest('hex')
      if (actual.toLowerCase() !== file.md5.toLowerCase()) {
        await unlink(tmpPath).catch(() => undefined)
        throw new Error(`MD5 mismatch for ${file.file}: expected ${file.md5}, got ${actual}`)
      }
      logger.debug('sophon', `  MD5 OK: ${file.file}`)
    }

    await rename(tmpPath, fullPath)
  }

  async downloadAll(onProgress?: (progress: DownloadProgress) => void): Promise<void> {
    if (!this.branch || !this.chunkBuild) {
      await this.fetchBranches()
      await this.fetchChunkBuild()
    }

    const allManifests = this.chunkBuild!.manifests
    const gameManifest = allManifests.find(m => m.matching_field === 'game')
    if (!gameManifest) throw new Error('No game manifest found in chunk build')

    const audioManifests = allManifests.filter(m => this.audioLang.includes(m.matching_field))
    const manifestsToProcess = [gameManifest, ...audioManifests]

    let totalCompressedSize = 0
    let totalFiles = 0
    for (const m of manifestsToProcess) {
      totalCompressedSize += Number(m.stats.compressed_size)
      totalFiles += Number(m.stats.file_count)
    }

    logger.info('sophon', `Total: ${totalFiles} files, ${totalCompressedSize} bytes compressed`)

    const speedTracker = new SpeedTracker()
    let downloadedBytes = 0
    let filesCompleted = 0
    let lastProgressReport = 0

    const reportProgress = (force = false) => {
      const now = Date.now()
      if (!force && now - lastProgressReport < PROGRESS_REPORT_THROTTLE_MS) return
      lastProgressReport = now
      onProgress?.({
        phase: 'download',
        totalBytes: totalCompressedSize,
        downloadedBytes,
        speed: speedTracker.bytesPerSecond,
        filesCompleted,
        totalFiles,
      })
    }

    reportProgress()

    for (const manifest of manifestsToProcess) {
      const prefix = manifest.chunk_download.url_prefix
      logger.info('sophon', `Processing manifest: ${manifest.matching_field}`)
      const files = await this.downloadAndParseManifest(manifest)

      const slots = Array.from({ length: Math.min(this.concurrency, files.length) }, (_, i) => i)
      await Promise.all(slots.map(slot => (async () => {
        for (let i = slot; i < files.length; i += this.concurrency) {
          if (this._cancelled) throw new Error('Download cancelled')
          const file = files[i]
          logger.debug('sophon', `  Downloading: ${file.file} (${file.size} bytes, ${file.chunks.length} chunks)`)
          await this.assembleFile(file, this.targetDir, prefix, (bytes) => {
            downloadedBytes += bytes
            speedTracker.addBytes(bytes)
            reportProgress()
          })
          filesCompleted++
          reportProgress(true)
        }
      })()))
    }

    onProgress?.({ phase: 'done', totalBytes: totalCompressedSize, downloadedBytes: totalCompressedSize, speed: 0, filesCompleted: totalFiles, totalFiles })

    logger.info('sophon', `Download complete: ${filesCompleted} files`)
  }

  getBranchTag(): string | null {
    return this.branch?.main?.tag || null
  }

  getTotalStats(): { compressedSize: number; uncompressedSize: number; fileCount: number; chunkCount: number } | null {
    if (!this.chunkBuild) return null
    let compressedSize = 0, uncompressedSize = 0, fileCount = 0, chunkCount = 0
    for (const m of this.chunkBuild.manifests) {
      compressedSize += Number(m.stats.compressed_size)
      uncompressedSize += Number(m.stats.uncompressed_size)
      fileCount += Number(m.stats.file_count)
      chunkCount += Number(m.stats.chunk_count)
    }
    return { compressedSize, uncompressedSize, fileCount, chunkCount }
  }
}

class SpeedTracker {
  private ring: Float64Array
  private head = 0
  private count = 0
  private windowMs = SPEED_TRACKER_WINDOW_MS
  private bucketSize = 200

  constructor() {
    this.ring = new Float64Array(this.bucketSize * 2)
  }

  addBytes(bytes: number) {
    const now = Date.now()
    const idx = (this.head % this.bucketSize) * 2
    this.ring[idx] = bytes
    this.ring[idx + 1] = now
    this.head++
    if (this.count < this.bucketSize) this.count++
  }

  get bytesPerSecond(): number {
    const now = Date.now()
    const cutoff = now - this.windowMs
    let totalBytes = 0
    const start = this.head - this.count
    const end = this.head
    let earliest = now
    for (let i = start; i < end; i++) {
      const idx = (i % this.bucketSize) * 2
      const time = this.ring[idx + 1]
      if (time >= cutoff) {
        totalBytes += this.ring[idx]
        if (time < earliest) earliest = time
      }
    }
    const elapsed = (now - earliest) / 1000
    if (elapsed < 0.5) return 0
    return totalBytes / elapsed
  }
}
