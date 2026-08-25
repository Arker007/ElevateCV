import { describe, it, expect } from 'vitest'
import { applyTemplateToMetadata } from './templateApply'
import { createDocument, defaultMetadata } from '@/data/defaults'
import { getTemplate } from '@/templates/registry'
import type { ResumeContent } from '@/core/types/document'

describe('applyTemplateToMetadata & adaptSectionsToColumns', () => {
  const doc = createDocument()
  const sampleContent: ResumeContent = structuredClone(doc.content)
  sampleContent.basics.name = 'Jane Doe'
  sampleContent.basics.summary = 'Experienced developer.'
  sampleContent.work = [
    {
      id: 'w1',
      name: 'Tech Corp',
      position: 'Senior Engineer',
      summary: 'Building systems',
      highlights: [],
      location: '',
      startDate: '2020-01',
      endDate: '2024-01',
      url: '',
    },
  ]
  sampleContent.education = [
    {
      id: 'e1',
      institution: 'State University',
      area: 'Computer Science',
      studyType: 'BS',
      summary: '',
      courses: [],
      location: '',
      startDate: '2016-01',
      endDate: '2020-01',
      score: '',
      url: '',
    },
  ]
  sampleContent.skills = [
    {
      id: 's1',
      name: 'Languages',
      keywords: ['TypeScript', 'Python'],
      level: '',
    },
  ]

  it('does NOT add unpopulated empty sections when switching to a 2-column template', () => {
    const cur = defaultMetadata({
      layout: {
        columns: 1,
        main: ['summary', 'work', 'education', 'skills'],
        aside: [],
      },
    })

    const clarity = getTemplate('clarity') // 2-column template
    const nextMeta = applyTemplateToMetadata(cur, clarity.defaults, sampleContent)

    expect(nextMeta.layout.columns).toBe(2)
    // Skills placed in sidebar because clarity aside defaults include skills
    expect(nextMeta.layout.aside).toEqual(['skills'])
    // Main column only contains the active sections: summary, work, education
    expect(nextMeta.layout.main).toEqual(['summary', 'work', 'education'])
    // Ensure no empty sections (projects, awards, languages, certificates, etc.) were injected
    expect(nextMeta.layout.main).not.toContain('projects')
    expect(nextMeta.layout.main).not.toContain('awards')
    expect(nextMeta.layout.main).not.toContain('certificates')
    expect(nextMeta.layout.aside).not.toContain('languages')
    expect(nextMeta.layout.aside).not.toContain('interests')
  })

  it('does NOT add unpopulated empty sections when switching back to a 1-column template', () => {
    const cur = defaultMetadata({
      layout: {
        columns: 2,
        main: ['summary', 'work', 'education'],
        aside: ['skills'],
      },
    })

    const obsidian = getTemplate('obsidian') // 1-column template
    const nextMeta = applyTemplateToMetadata(cur, obsidian.defaults, sampleContent)

    expect(nextMeta.layout.columns).toBe(1)
    expect(nextMeta.layout.aside).toEqual([])
    expect(nextMeta.layout.main).toEqual(['summary', 'work', 'education', 'skills'])
    expect(nextMeta.layout.main).not.toContain('projects')
    expect(nextMeta.layout.main).not.toContain('certificates')
    expect(nextMeta.layout.main).not.toContain('languages')
  })

  it('preserves an empty section if user explicitly added it to layout', () => {
    const cur = defaultMetadata({
      layout: {
        columns: 1,
        main: ['summary', 'work', 'education', 'skills', 'projects'],
        aside: [],
      },
    })

    const clarity = getTemplate('clarity')
    const nextMeta = applyTemplateToMetadata(cur, clarity.defaults, sampleContent)

    expect(nextMeta.layout.main).toContain('projects')
    expect(nextMeta.layout.main).not.toContain('awards')
    expect(nextMeta.layout.main).not.toContain('certificates')
  })

  it('preserves custom sections across column transitions', () => {
    const cur = defaultMetadata({
      layout: {
        columns: 1,
        main: ['summary', 'work', 'custom-123'],
        aside: [],
      },
    })

    const clarity = getTemplate('clarity')
    const nextMeta = applyTemplateToMetadata(cur, clarity.defaults, sampleContent)

    expect(nextMeta.layout.main).toContain('custom-123')
  })
})
