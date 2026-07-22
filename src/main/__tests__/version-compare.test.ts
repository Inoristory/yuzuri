import { describe, it, expect, vi } from 'vitest'

vi.mock('electron', () => ({
  app: { getPath: () => '' },
}))

vi.mock('fs/promises', () => ({
  readFile: vi.fn(),
  stat: vi.fn(),
  readdir: vi.fn(),
  rm: vi.fn(),
  lstat: vi.fn(),
}))

vi.mock('fs', () => ({
  readFileSync: vi.fn(),
  existsSync: vi.fn(() => false),
}))

vi.mock('../logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }))
vi.mock('../settings', () => ({ settingsStore: { read: vi.fn(() => ({})) } }))

import { compareVersions } from '../game-maintenance'

describe('compareVersions', () => {
  it('returns 0 for equal versions', () => {
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0)
  })

  it('returns positive when left is greater', () => {
    expect(compareVersions('2.0.0', '1.0.0')).toBeGreaterThan(0)
  })

  it('returns negative when right is greater', () => {
    expect(compareVersions('1.0.0', '2.0.0')).toBeLessThan(0)
  })

  it('handles multi-digit segments', () => {
    expect(compareVersions('1.10.0', '1.2.0')).toBeGreaterThan(0)
  })

  it('handles different length version strings', () => {
    expect(compareVersions('1.0.0.1', '1.0.0')).toBeGreaterThan(0)
  })

  it('returns 0 when both are null', () => {
    expect(compareVersions(null, null)).toBe(0)
  })

  it('returns 0 when left is null', () => {
    expect(compareVersions(null, '1.0.0')).toBe(0)
  })

  it('returns 0 when right is null', () => {
    expect(compareVersions('1.0.0', null)).toBe(0)
  })

  it('handles version with non-numeric suffixes', () => {
    expect(compareVersions('1.0.0-beta', '1.0.0-alpha')).toBeGreaterThan(0)
  })

  it('handles empty string gracefully', () => {
    expect(compareVersions('', '1.0.0')).toBe(0)
  })
})
