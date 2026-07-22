import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockReadFileSync = vi.fn()
const mockExistsSync = vi.fn()

vi.mock('fs', () => ({
  readFileSync: (...args: unknown[]) => mockReadFileSync(...args),
  existsSync: (...args: unknown[]) => mockExistsSync(...args),
}))

vi.mock('fs/promises', () => ({
  mkdir: vi.fn(),
  writeFile: vi.fn(),
  readFile: vi.fn(),
  copyFile: vi.fn(),
  rename: vi.fn(),
  unlink: vi.fn(),
}))

import { SettingsStore } from '../settings-store'

describe('SettingsStore', () => {
  let store: SettingsStore

  beforeEach(() => {
    vi.clearAllMocks()
    store = new SettingsStore(() => '/mock/user-data')
  })

  describe('loadRaw', () => {
    it('returns empty object JSON when file does not exist', () => {
      mockReadFileSync.mockImplementation(() => { throw new Error('ENOENT') })
      mockExistsSync.mockReturnValue(false)
      expect(store.loadRaw()).toBe('{}')
    })

    it('returns file contents when file exists', () => {
      mockReadFileSync.mockReturnValue('{"closeToTray": false}')
      mockExistsSync.mockReturnValue(true)
      expect(store.loadRaw()).toBe('{"closeToTray": false}')
    })
  })

  describe('loadNormalized', () => {
    it('returns empty object for invalid JSON', () => {
      mockReadFileSync.mockReturnValue('invalid json')
      mockExistsSync.mockReturnValue(true)
      expect(store.loadNormalized()).toEqual({})
    })

    it('normalizes settings correctly', () => {
      mockReadFileSync.mockReturnValue(JSON.stringify({
        closeToTray: true,
        hideAfterLaunch: false,
        downloadSpeedLimit: 1024,
        recentGames: ['genshin', 'starrail'],
        customPaths: { genshin: 'C:\\Game' },
      }))
      mockExistsSync.mockReturnValue(true)
      const result = store.loadNormalized()
      expect(result.closeToTray).toBe(true)
      expect(result.hideAfterLaunch).toBe(false)
      expect(result.downloadSpeedLimit).toBe(1024)
      expect(result.recentGames).toEqual(['genshin', 'starrail'])
      expect(result.customPaths).toEqual({ genshin: 'C:\\Game' })
    })

    it('filters out invalid settings types', () => {
      mockReadFileSync.mockReturnValue(JSON.stringify({
        closeToTray: 'not-boolean',
        downloadSpeedLimit: 'string',
        recentGames: 'not-array',
      }))
      mockExistsSync.mockReturnValue(true)
      const result = store.loadNormalized()
      expect(result.closeToTray).toBeUndefined()
      expect(result.downloadSpeedLimit).toBeUndefined()
      expect(result.recentGames).toBeUndefined()
    })
  })
})
