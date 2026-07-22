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

export { RECENT_GAMES_MAX, PATH_VALIDATION_TTL, POLL_INTERVAL, POLL_START_DELAY, LAUNCH_TIMEOUT, SAVE_DEBOUNCE_MS, MAX_LAUNCH_LOG_ENTRIES } from '../../../shared/constants'
