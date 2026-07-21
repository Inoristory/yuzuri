export const SERVER_LABELS: Record<string, string> = {
  'cn': '国服',
  'global': '国际服',
  'bilibili': 'B服'
}

export const DETECT_METHOD_LABELS: Record<string, string> = {
  'registry': '注册表',
  'scan': '自动扫描',
  'custom': '自定义'
}

export function getServerLabel(serverId: string | null): string {
  return serverId ? SERVER_LABELS[serverId] || serverId : ''
}

export function getDetectMethodLabel(method: string | null): string {
  return method ? DETECT_METHOD_LABELS[method] || method : ''
}

export const RECENT_GAMES_MAX = 6
export const PATH_VALIDATION_TTL = 30000
export const POLL_INTERVAL = 2000
export const POLL_START_DELAY = 800
export const LAUNCH_TIMEOUT = 30000
export const SAVE_DEBOUNCE_MS = 300
export const MAX_LAUNCH_LOG_ENTRIES = 80
