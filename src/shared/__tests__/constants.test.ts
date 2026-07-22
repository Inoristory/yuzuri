import { describe, it, expect } from 'vitest'
import {
  GAME_META, LAUNCHER_IDS, RECENT_GAMES_MAX, POLL_INTERVAL,
  POLL_START_DELAY, SAVE_DEBOUNCE_MS, DOWNLOAD_CONCURRENCY,
} from '../constants'

describe('constants', () => {
  it('GAME_META contains expected games', () => {
    expect(GAME_META.honkai3).toBeDefined()
    expect(GAME_META.genshin).toBeDefined()
    expect(GAME_META.starrail).toBeDefined()
    expect(GAME_META.zzz).toBeDefined()
  })

  it('GAME_META games have cn and global', () => {
    for (const [key, value] of Object.entries(GAME_META)) {
      expect(value.cn).toBeTypeOf('string')
      expect(value.cn.length).toBeGreaterThan(0)
      expect(value.global).toBeTypeOf('string')
      expect(value.global.length).toBeGreaterThan(0)
    }
  })

  it('GAME_META has correct bilibili entries', () => {
    expect(GAME_META.genshin.bilibili).toBeDefined()
    expect(GAME_META.starrail.bilibili).toBeDefined()
    expect(GAME_META.zzz.bilibili).toBeDefined()
    expect(GAME_META.honkai3.bilibili).toBeUndefined()
  })

  it('LAUNCHER_IDS has required keys', () => {
    expect(LAUNCHER_IDS.cn).toBeDefined()
    expect(LAUNCHER_IDS.global).toBeDefined()
    expect(LAUNCHER_IDS.bilibili_genshin).toBeDefined()
    expect(LAUNCHER_IDS.bilibili_starrail).toBeDefined()
    expect(LAUNCHER_IDS.bilibili_zzz).toBeDefined()
  })

  it('timing constants are positive', () => {
    expect(RECENT_GAMES_MAX).toBeGreaterThan(0)
    expect(POLL_INTERVAL).toBeGreaterThan(0)
    expect(POLL_START_DELAY).toBeGreaterThan(0)
    expect(SAVE_DEBOUNCE_MS).toBeGreaterThan(0)
    expect(DOWNLOAD_CONCURRENCY).toBeGreaterThan(0)
  })
})
