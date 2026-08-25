import { describe, it, expect } from 'vitest'
import { convertSimplifiedSchema, fromJsonResume } from './io'

describe('convertSimplifiedSchema & JSON Parsing', () => {
  it('correctly maps multi-word categories and preserves distinct skill/instrument sections', () => {
    const rawJson = {
      heading: {
        name: 'VAISHALI SHARMA',
        email: 'vssharma70166@gmail.com',
      },
      sections: [
        {
          title: 'Technical Skills',
          category: 'skills',
          content: [
            { name: 'Quality & Compliance', keywords: ['GLP', 'GMP'] }
          ]
        },
        {
          title: 'Instruments',
          category: 'skills',
          content: [
            { name: 'Hands-on', keywords: ['UV-Vis', 'FT-IR'] }
          ]
        },
        {
          title: 'Certifications / Workshops',
          category: 'certifications / workshops',
          content: [
            { name: 'Basics in Industrial Chemistry' }
          ]
        },
        {
          title: 'Declaration',
          category: 'declaration',
          content: [
            { text: 'I hereby declare that the details furnished above are true.', place: 'Ankleshwar', signature: 'VAISHALI SHARMA' }
          ]
        }
      ]
    }

    const doc = fromJsonResume(rawJson)

    // Check basic header
    expect(doc.content.basics.name).toBe('VAISHALI SHARMA')

    // Primary skills keeps Technical Skills
    expect(doc.content.skills.length).toBe(1)
    expect(doc.content.skills[0].name).toBe('Quality & Compliance')

    // Secondary skills (Instruments) creates a custom section preserving its heading and items
    expect(doc.content.custom.length).toBeGreaterThanOrEqual(2)
    const customInst = doc.content.custom.find(c => c.name === 'Instruments')
    expect(customInst).toBeDefined()
    expect(customInst?.items.length).toBe(1)

    // Certificates / Workshops mapped without being dropped
    expect(doc.content.certificates.length).toBe(1)
    expect(doc.content.certificates[0].name).toBe('Basics in Industrial Chemistry')

    // Declaration custom section preserves text content
    const customDecl = doc.content.custom.find(c => c.name === 'Declaration')
    expect(customDecl).toBeDefined()
    expect(customDecl?.items[0].summary).toBe('I hereby declare that the details furnished above are true.')
  })
})
