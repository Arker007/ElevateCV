import { describe, expect, it } from 'vitest'
import { computeStorageNotice } from './DashboardPage'

describe('computeStorageNotice', () => {
  const base = {
    durability: 'granted' as const,
    library: [{ createdAt: 1000 }],
    lastBackup: 1000,
    dismissedAt: { durability: 0, backup: 0 },
    now: 1000,
  }

  it('returns null when library is empty', () => {
    expect(computeStorageNotice({ ...base, library: [] })).toBeNull()
  })

  it('returns durability when durability status is denied and dismissal window has passed', () => {
    expect(
      computeStorageNotice({
        ...base,
        durability: 'denied',
        now: 1000 + 15 * 24 * 60 * 60 * 1000,
      })
    ).toBe('durability')
  })

  it('suppresses durability when recently dismissed', () => {
    const now = 1000 + 10 * 24 * 60 * 60 * 1000
    expect(
      computeStorageNotice({
        ...base,
        durability: 'denied',
        dismissedAt: { durability: now - 1000, backup: 0 },
        now,
      })
    ).toBeNull()
  })

  it('returns backup when oldest resume settled in and backup is stale', () => {
    const now = 1000 + 15 * 24 * 60 * 60 * 1000
    expect(
      computeStorageNotice({
        ...base,
        lastBackup: 0,
        now,
      })
    ).toBe('backup')
  })

  it('suppresses backup staleness if oldest resume is newer than 2 days', () => {
    const now = 1000 + 24 * 60 * 60 * 1000 // 1 day old
    expect(
      computeStorageNotice({
        ...base,
        library: [{ createdAt: 1000 }],
        lastBackup: 0,
        now,
      })
    ).toBeNull()
  })

  it('suppresses backup notice if backup is fresh', () => {
    const now = 1000 + 15 * 24 * 60 * 60 * 1000
    expect(
      computeStorageNotice({
        ...base,
        lastBackup: now - 2 * 24 * 60 * 60 * 1000, // backed up 2 days ago
        now,
      })
    ).toBeNull()
  })

  it('suppresses backup notice if recently dismissed', () => {
    const now = 1000 + 15 * 24 * 60 * 60 * 1000
    expect(
      computeStorageNotice({
        ...base,
        lastBackup: 0,
        dismissedAt: { durability: 0, backup: now - 1000 },
        now,
      })
    ).toBeNull()
  })

  it('prioritises durability notice over backup staleness', () => {
    const now = 1000 + 15 * 24 * 60 * 60 * 1000
    expect(
      computeStorageNotice({
        ...base,
        durability: 'denied',
        lastBackup: 0,
        now,
      })
    ).toBe('durability')
  })
})
