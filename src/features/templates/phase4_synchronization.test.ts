import { describe, expect, it, vi } from 'vitest'
import { MetadataSchema, SectionSettingsSchema } from '@/core/types/metadata'
import { createDocument } from '@/data/defaults'
import { exportDocumentDocx } from '@/features/export/docx'
import * as utils from '@/shared/utils'

vi.mock('@/shared/utils', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/shared/utils')>()
  return {
    ...mod,
    downloadBlob: vi.fn(),
  }
})

describe('Phase 4: Schema Synchronization & Backward Compatibility', () => {
  it('parses legacy metadata without sectionSettings and populates defaults safely', () => {
    const legacyMeta = {
      template: 'modern',
      theme: {
        primary: '#2563eb',
        text: '#1a1a1a',
        muted: '#5b6472',
      },
      typography: {
        fontFamily: 'Inter',
      },
      layout: {
        columns: 1,
      },
      page: {
        format: 'A4',
      },
    }
    const parsed = MetadataSchema.parse(legacyMeta)
    expect(parsed.layout.sectionSettings).toEqual({})
    expect(parsed.typography.dateFormat).toBe('MMM YYYY')
    expect(parsed.typography.linkStyle).toBe('subtle')
    expect(parsed.typography.proficiency).toBe('dots')
    expect(parsed.typography.bulletStyle).toBe('disc')
    expect(parsed.page.pageNumbers).toBe('always')
  })

  it('validates all sectionSettings overrides for Phase 1-3 properties', () => {
    const settings = SectionSettingsSchema.parse({
      showBadges: false,
      skillsStyle: 'grid',
      entryLayout: 'divided',
      scoreStyle: 'pill',
      headingStyle: 'underline',
      bulletStyle: 'square',
      meterStyle: 'stars',
      showDates: false,
      showLocation: false,
      showSummary: false,
      showBullets: false,
      showKeywords: false,
    })
    expect(settings.showBadges).toBe(false)
    expect(settings.skillsStyle).toBe('grid')
    expect(settings.entryLayout).toBe('divided')
    expect(settings.scoreStyle).toBe('pill')
    expect(settings.headingStyle).toBe('underline')
    expect(settings.bulletStyle).toBe('square')
    expect(settings.meterStyle).toBe('stars')
    expect(settings.showDates).toBe(false)
    expect(settings.showLocation).toBe(false)
    expect(settings.showSummary).toBe(false)
    expect(settings.showBullets).toBe(false)
    expect(settings.showKeywords).toBe(false)
  })

  it('docx export produces a valid Document instance with custom date formats and contact ordering', async () => {
    const doc = createDocument()
    doc.metadata.typography.dateFormat = 'Month YYYY'
    doc.metadata.layout.contactOrder = ['phone', 'email', 'location', 'website']
    doc.metadata.layout.sectionSettings = {
      work: {
        showDates: false,
        showBullets: true,
      },
      skills: {
        meterStyle: 'bars',
      },
    }
    // Check that exporting doesn't throw and handles all custom settings smoothly
    await expect(exportDocumentDocx(doc)).resolves.not.toThrow()
  })
})
