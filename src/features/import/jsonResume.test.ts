import { describe, it, expect } from 'vitest'
import { fromJsonResume, convertSimplifiedSchema } from '@/features/export/io'
import { sectionLabel } from '@/core/sections'
import { resumeFileBase, resumeFilename } from '@/shared/utils'

describe('JSON Title to Section Name Preservation', () => {
  it('preserves exact section titles from sections array in JSON', () => {
    const jsonInput = {
      heading: {
        name: 'Jane Doe',
        email: 'jane@example.com',
      },
      sections: [
        {
          title: 'SCHOLASTIC RECORD',
          category: 'education',
          content: [
            {
              institution: 'Harvard University',
              studyType: 'Master of Science',
              area: 'Computer Science',
            },
          ],
        },
        {
          title: 'PROFESSIONAL EXPERIENCE',
          category: 'work',
          content: [
            {
              name: 'Google',
              position: 'Staff Software Engineer',
            },
          ],
        },
        {
          title: 'TECHNICAL & INSTRUMENTAL PROFICIENCIES',
          category: 'skills',
          content: [
            {
              name: 'Core Skills',
              keywords: ['React', 'TypeScript', 'Node.js'],
            },
          ],
        },
        {
          title: 'RESEARCH & DISSERTATION',
          category: 'projects',
          content: [
            {
              name: 'Deep Neural Optimization',
              description: 'Novel optimization algorithm for sparse networks.',
            },
          ],
        },
        {
          title: 'CONFERENCES & SEMINARS',
          category: 'custom',
          content: [
            {
              name: 'Keynote Speaker at TechConf 2025',
              summary: 'Presented architectural overview.',
            },
          ],
        },
      ],
    }

    const doc = fromJsonResume(jsonInput)

    expect(doc.metadata.layout.headings?.['education']).toBe('SCHOLASTIC RECORD')
    expect(doc.metadata.layout.headings?.['work']).toBe('PROFESSIONAL EXPERIENCE')
    expect(doc.metadata.layout.headings?.['skills']).toBe('TECHNICAL & INSTRUMENTAL PROFICIENCIES')
    expect(doc.metadata.layout.headings?.['projects']).toBe('RESEARCH & DISSERTATION')

    expect(sectionLabel('education', doc)).toBe('SCHOLASTIC RECORD')
    expect(sectionLabel('work', doc)).toBe('PROFESSIONAL EXPERIENCE')
    expect(sectionLabel('skills', doc)).toBe('TECHNICAL & INSTRUMENTAL PROFICIENCIES')
    expect(sectionLabel('projects', doc)).toBe('RESEARCH & DISSERTATION')

    const customSec = doc.content.custom[0]
    expect(customSec.name).toBe('CONFERENCES & SEMINARS')
    expect(sectionLabel(`custom-${customSec.id}`, doc)).toBe('CONFERENCES & SEMINARS')
  })

  it('preserves top-level headings map in JSON Resume', () => {
    const raw = {
      basics: { name: 'Alex Smith' },
      work: [{ name: 'Acme', position: 'Lead' }],
      headings: {
        work: 'CAREER HISTORY',
        education: 'ACADEMIC BACKGROUND',
      },
    }

    const doc = fromJsonResume(raw)
    expect(doc.metadata.layout.headings?.['work']).toBe('CAREER HISTORY')
    expect(doc.metadata.layout.headings?.['education']).toBe('ACADEMIC BACKGROUND')
    expect(sectionLabel('work', doc)).toBe('CAREER HISTORY')
  })

  it('generates simplified, clean export filenames', () => {
    expect(resumeFileBase('Jane Doe', 'Software Engineer')).toBe('Jane_Doe_Resume')
    expect(resumeFileBase('Jane Doe Resume', 'Untitled')).toBe('Jane_Doe_Resume')
    expect(resumeFileBase('', 'Senior Frontend Engineer')).toBe('Senior_Frontend_Engineer_Resume')
    expect(resumeFileBase('', 'Technical Resume')).toBe('Technical_Resume')
    expect(resumeFileBase('', '')).toBe('Resume')

    expect(resumeFilename('Jane Doe', 'Software Engineer', 'pdf')).toBe('Jane_Doe_Resume.pdf')
    expect(resumeFilename('Jane Doe', 'Software Engineer', 'json')).toBe('Jane_Doe_Resume.json')
    expect(resumeFilename('Jane Doe', 'Software Engineer', 'docx')).toBe('Jane_Doe_Resume.docx')
  })
})
