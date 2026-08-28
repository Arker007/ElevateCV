import { describe, expect, it } from 'vitest'
import { PageSchema, SectionSettingsSchema } from './metadata'

describe('PageSchema.breaks (pinned page breaks, 2026-08-17)', () => {
  it('defaults to an empty pin list (existing docs parse unchanged)', () => {
    const page = PageSchema.parse({})
    expect(page.breaks).toEqual([])
  })

  it('round-trips section and entry pins', () => {
    const page = PageSchema.parse({ breaks: [{ section: 'skills' }, { section: 'work', itemId: 'w2' }] })
    expect(page.breaks).toEqual([{ section: 'skills' }, { section: 'work', itemId: 'w2' }])
    expect(PageSchema.parse(JSON.parse(JSON.stringify(page))).breaks).toEqual(page.breaks)
  })
})

describe('PageSchema.pageNumbers', () => {
  it('accepts multi-page, always, never, none, and directional variants', () => {
    expect(PageSchema.parse({ pageNumbers: 'multi-page' }).pageNumbers).toBe('multi-page')
    expect(PageSchema.parse({ pageNumbers: 'always' }).pageNumbers).toBe('always')
    expect(PageSchema.parse({ pageNumbers: 'never' }).pageNumbers).toBe('never')
    expect(PageSchema.parse({ pageNumbers: 'none' }).pageNumbers).toBe('none')
    expect(PageSchema.parse({ pageNumbers: 'bottom-center' }).pageNumbers).toBe('bottom-center')
    expect(PageSchema.parse({}).pageNumbers).toBe('always')
  })
})

describe('SectionSettingsSchema (Phase 3 section overrides)', () => {
  it('validates per-section toggles and style overrides', () => {
    const parsed = SectionSettingsSchema.parse({
      showBullets: false,
      showDates: false,
      showLocation: true,
      headingStyle: 'boxed',
      meterStyle: 'bars',
      bulletStyle: 'square',
    })
    expect(parsed.showBullets).toBe(false)
    expect(parsed.showDates).toBe(false)
    expect(parsed.headingStyle).toBe('boxed')
    expect(parsed.meterStyle).toBe('bars')
    expect(parsed.bulletStyle).toBe('square')
  })
})
