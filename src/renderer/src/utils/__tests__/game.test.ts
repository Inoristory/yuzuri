import { describe, it, expect } from 'vitest'
import { getServerLabel, getDetectMethodLabel, SERVER_LABELS, DETECT_METHOD_LABELS } from '../game'

describe('getServerLabel', () => {
  it('returns Chinese label for cn', () => {
    expect(getServerLabel('cn')).toBe('国服')
  })

  it('returns Chinese label for global', () => {
    expect(getServerLabel('global')).toBe('国际服')
  })

  it('returns Chinese label for bilibili', () => {
    expect(getServerLabel('bilibili')).toBe('B服')
  })

  it('returns empty string for null', () => {
    expect(getServerLabel(null)).toBe('')
  })

  it('returns the serverId for unknown values', () => {
    expect(getServerLabel('unknown')).toBe('unknown')
  })

  it('all SERVER_LABELS values are non-empty', () => {
    for (const [key, value] of Object.entries(SERVER_LABELS)) {
      expect(value).toBeTypeOf('string')
      expect(value.length).toBeGreaterThan(0)
    }
  })
})

describe('getDetectMethodLabel', () => {
  it('returns Chinese label for registry', () => {
    expect(getDetectMethodLabel('registry')).toBe('注册表')
  })

  it('returns Chinese label for scan', () => {
    expect(getDetectMethodLabel('scan')).toBe('自动扫描')
  })

  it('returns Chinese label for custom', () => {
    expect(getDetectMethodLabel('custom')).toBe('自定义')
  })

  it('returns empty string for null', () => {
    expect(getDetectMethodLabel(null)).toBe('')
  })

  it('all DETECT_METHOD_LABELS values are non-empty', () => {
    for (const [key, value] of Object.entries(DETECT_METHOD_LABELS)) {
      expect(value).toBeTypeOf('string')
      expect(value.length).toBeGreaterThan(0)
    }
  })
})
