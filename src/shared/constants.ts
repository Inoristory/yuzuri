export const GAME_META: Record<string, { cn: string; global: string; bilibili?: string }> = {
  honkai3: { cn: 'osvnlOc0S8', global: '5TIVvvcwtM' },
  genshin: { cn: '1Z8W5NHUQb', global: 'gopR6Cufr3', bilibili: 'T2S0Gz4Dr2' },
  starrail: { cn: '64kMb5iAWu', global: '4ziysqXOQ8', bilibili: 'EdtUqXfCHh' },
  zzz: { cn: 'x6znKlJ0xK', global: 'U5hbdsT9W7', bilibili: 'HXAFlmYa17' },
}

export const LAUNCHER_IDS: Record<string, string> = {
  cn: 'jGHBHlcOq1',
  global: 'VYTpXlbWo8',
  bilibili_genshin: 'umfgRO5gh5',
  bilibili_starrail: '6P5gHMNyK3',
  bilibili_zzz: 'xV0f4r1GT0',
}

export const DOWNLOAD_CONCURRENCY = 4
export const SPEED_TRACKER_WINDOW_MS = 5000
export const UPDATE_CACHE_TTL = 5 * 60 * 1000
export const REGISTRY_CACHE_TTL = 60000
export const COMPANIES_CACHE_TTL = 30000
export const GAME_PATH_CACHE_TTL = 60000
export const GAME_DETAILS_CACHE_TTL = 5 * 60 * 1000
export const RECENT_GAMES_MAX = 6
export const PATH_VALIDATION_TTL = 30000
export const POLL_INTERVAL = 2000
export const POLL_START_DELAY = 800
export const LAUNCH_TIMEOUT = 30000
export const SAVE_DEBOUNCE_MS = 300
export const MAX_LAUNCH_LOG_ENTRIES = 80
export const PATH_VALIDATION_WORKERS = 4
export const GIVE_UP_AFTER_MS = 30000
export const EXE_SEARCH_MAX_DEPTH = 6
export const UNINSTALL_MAX_RETRIES = 3
export const UNINSTALL_RETRY_DELAY = 150
export const RUNTIME_MONITOR_INTERVAL = 2000

export const SCAN_SUBDIRS = ['', 'game', 'launcher', 'bin', 'windows', 'Win64', 'Binaries/Win64', 'content', 'Game']
export const MIHOYO_COMPANY_ID = 'miHoYo'

export const PROGRESS_REPORT_THROTTLE_MS = 200

export const PROTECTED_PATH_NAMES = ['home', 'desktop', 'documents', 'downloads', 'userData'] as const
