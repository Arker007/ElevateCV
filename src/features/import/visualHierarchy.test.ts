import { describe, it, expect } from 'vitest'
import { buildLinesFromSpans, segmentLineSpans } from './layout/lineBuilder'
import { analyzeTypography } from './typography/fontHierarchy'
import { detectLayoutColumns, partitionPageIntoColumns } from './layout/columnDetector'
import { buildBlocksFromColumns } from './layout/blockBuilder'
import { detectSections, isTrueSectionHeader } from './sections/sectionDetector'
import { extractContact } from './extractors/contact'
import { extractExperience } from './extractors/experience'
import { extractEducation } from './extractors/education'
import { extractSkills, tokenizeSkillString } from './extractors/skills'
import { parseDateRange } from './normalization/dates'
import { auditAndSanitizeResumeContent, cleanCandidateName, sanitizeUrl, validateDateRangeOrder } from './normalization/sanity'
import { RawTextSpan } from './domain/spans'
import type { ResumeContent } from '@/core/types/document'

describe('Visual Hierarchy & Typography Resume Parser', () => {
  it('correctly reconstructs lines and determines relative typography levels', () => {
    const mockSpans: RawTextSpan[] = [
      {
        id: 's1',
        text: 'VAISHALI SHARMA',
        page: 1,
        x: 50,
        y: 40,
        width: 200,
        height: 18,
        fontSize: 18,
        fontWeight: 700,
        isBold: true,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 40],
      },
      {
        id: 's2',
        text: 'vaishali@example.com | +91 9876543210',
        page: 1,
        x: 50,
        y: 65,
        width: 250,
        height: 10,
        fontSize: 10,
        fontWeight: 400,
        isBold: false,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 65],
      },
      {
        id: 's3',
        text: 'TECHNICAL SKILLS',
        page: 1,
        x: 50,
        y: 100,
        width: 140,
        height: 14,
        fontSize: 14,
        fontWeight: 700,
        isBold: true,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 100],
      },
      {
        id: 's4',
        text: 'Python, TypeScript, React, PostgreSQL',
        page: 1,
        x: 50,
        y: 120,
        width: 280,
        height: 10,
        fontSize: 10,
        fontWeight: 400,
        isBold: false,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 120],
      },
    ]

    const lines = buildLinesFromSpans(mockSpans)
    expect(lines.length).toBe(4)

    const { lines: styledLines, medianBodyFont } = analyzeTypography(lines)
    expect(medianBodyFont).toBe(10)
    expect(styledLines[0].style.relativeLevel).toBe(5) // Name level
    expect(styledLines[2].style.relativeLevel).toBe(4) // Heading level
  })

  it('partitions two-column layout into isolated column streams prior to Y-sorting', () => {
    // Left column: Skills at Y=100 and Y=120
    // Right column: Experience at Y=100 and Y=120
    // If sorted globally by Y first, lines would merge.
    // With partitionPageIntoColumns, Left and Right columns are separated.
    const twoColSpans: RawTextSpan[] = [
      {
        id: 'left_header',
        text: 'SKILLS',
        page: 1,
        x: 40,
        y: 100,
        width: 80,
        height: 14,
        fontSize: 14,
        fontWeight: 700,
        isBold: true,
        isItalic: false,
        transform: [1, 0, 0, 1, 40, 100],
      },
      {
        id: 'right_header',
        text: 'EXPERIENCE',
        page: 1,
        x: 320,
        y: 100,
        width: 100,
        height: 14,
        fontSize: 14,
        fontWeight: 700,
        isBold: true,
        isItalic: false,
        transform: [1, 0, 0, 1, 320, 100],
      },
      {
        id: 'left_item',
        text: 'HPLC, UV-Vis, FTIR',
        page: 1,
        x: 40,
        y: 120,
        width: 150,
        height: 10,
        fontSize: 10,
        fontWeight: 400,
        isBold: false,
        isItalic: false,
        transform: [1, 0, 0, 1, 40, 120],
      },
      {
        id: 'right_item',
        text: 'Research Intern at CUG',
        page: 1,
        x: 320,
        y: 120,
        width: 180,
        height: 10,
        fontSize: 10,
        fontWeight: 400,
        isBold: false,
        isItalic: false,
        transform: [1, 0, 0, 1, 320, 120],
      },
    ]

    const partitioned = partitionPageIntoColumns(twoColSpans)
    expect(partitioned.length).toBe(2)

    const leftColSpans = partitioned[0]
    const rightColSpans = partitioned[1]

    expect(leftColSpans.map((s) => s.text)).toContain('SKILLS')
    expect(leftColSpans.map((s) => s.text)).toContain('HPLC, UV-Vis, FTIR')
    expect(leftColSpans.map((s) => s.text)).not.toContain('EXPERIENCE')

    expect(rightColSpans.map((s) => s.text)).toContain('EXPERIENCE')
    expect(rightColSpans.map((s) => s.text)).toContain('Research Intern at CUG')
    expect(rightColSpans.map((s) => s.text)).not.toContain('SKILLS')
  })

  it('validates true section headers with strict length, punctuation, and typography bounds', () => {
    const bodyFont = 10

    const makeLine = (text: string, fontSize: number, isBold: boolean) => ({
      id: 'l1',
      page: 1,
      text,
      spans: [],
      boundingBox: { x: 50, y: 100, width: 120, height: fontSize },
      style: {
        styleId: 's',
        fontSize,
        fontWeight: isBold ? 700 : 400,
        isBold,
        isItalic: false,
        relativeLevel: fontSize >= 14 ? 4 : 2,
        capitalization: 'upper' as const,
        alignment: 'left' as const,
        indentation: 50,
        spacingBefore: 0,
        spacingAfter: 0,
      },
    })

    // Valid section headers
    expect(isTrueSectionHeader(makeLine('WORK EXPERIENCE', 14, true), bodyFont).isValid).toBe(true)
    expect(isTrueSectionHeader(makeLine('TECHNICAL SKILLS', 14, true), bodyFont).isValid).toBe(true)
    expect(isTrueSectionHeader(makeLine('EDUCATION', 13, true), bodyFont).isValid).toBe(true)

    // Sub-headings, roles, or long sentences should fail
    expect(isTrueSectionHeader(makeLine('Senior Software Engineer at Acme Corp', 12, true), bodyFont).isValid).toBe(false)
    expect(isTrueSectionHeader(makeLine('Synthesized 14 bioactive heterocycles with 88% yield.', 10, false), bodyFont).isValid).toBe(false)
    expect(isTrueSectionHeader(makeLine('CURRICULUM VITAE', 20, true), bodyFont).isValid).toBe(false) // Document banner
  })

  it('detects sections and extracts structured entities', () => {
    const mockSpans: RawTextSpan[] = [
      {
        id: 's1',
        text: 'Alex Morgan',
        page: 1,
        x: 50,
        y: 30,
        width: 150,
        height: 18,
        fontSize: 18,
        fontWeight: 700,
        isBold: true,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 30],
      },
      {
        id: 's2',
        text: 'alex.morgan@domain.com',
        page: 1,
        x: 50,
        y: 55,
        width: 150,
        height: 10,
        fontSize: 10,
        fontWeight: 400,
        isBold: false,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 55],
      },
      {
        id: 's3',
        text: 'EXPERIENCE',
        page: 1,
        x: 50,
        y: 90,
        width: 100,
        height: 14,
        fontSize: 14,
        fontWeight: 700,
        isBold: true,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 90],
      },
      {
        id: 's4',
        text: 'Senior Software Engineer',
        page: 1,
        x: 50,
        y: 115,
        width: 180,
        height: 11,
        fontSize: 11,
        fontWeight: 700,
        isBold: true,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 115],
      },
      {
        id: 's5',
        text: 'Acme Corp, San Francisco, CA · Jan 2022 - Present',
        page: 1,
        x: 50,
        y: 130,
        width: 300,
        height: 10,
        fontSize: 10,
        fontWeight: 400,
        isBold: false,
        isItalic: true,
        transform: [1, 0, 0, 1, 50, 130],
      },
      {
        id: 's6',
        text: '• Built high throughput distributed data ingest pipelines.',
        page: 1,
        x: 60,
        y: 145,
        width: 320,
        height: 10,
        fontSize: 10,
        fontWeight: 400,
        isBold: false,
        isItalic: false,
        transform: [1, 0, 0, 1, 60, 145],
      },
    ]

    const lines = buildLinesFromSpans(mockSpans)
    const { lines: styledLines } = analyzeTypography(lines)
    const columns = detectLayoutColumns(styledLines)
    const blocks = buildBlocksFromColumns(columns)
    const sections = detectSections(blocks)

    const contact = extractContact(blocks)
    expect(contact.name.value).toBe('Alex Morgan')
    expect(contact.email.value).toBe('alex.morgan@domain.com')

    const expSec = sections.find((s) => s.key === 'experience')
    expect(expSec).toBeDefined()

    const experience = extractExperience(expSec)
    expect(experience.length).toBeGreaterThanOrEqual(1)
    expect(experience[0].position).toContain('Senior Software Engineer')
    expect(experience[0].isCurrent).toBe(true)
    expect(experience[0].description.length).toBe(1)
  })

  it('correctly segments tab-separated intraline role and right-aligned dates', () => {
    const mockSpans: RawTextSpan[] = [
      {
        id: 's1',
        text: 'Lead Data Scientist',
        page: 1,
        x: 50,
        y: 100,
        width: 140,
        height: 11,
        fontSize: 11,
        fontWeight: 700,
        isBold: true,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 100],
      },
      {
        id: 's2',
        text: 'Feb 2021 - Present',
        page: 1,
        x: 420,
        y: 100,
        width: 120,
        height: 10,
        fontSize: 10,
        fontWeight: 400,
        isBold: false,
        isItalic: false,
        transform: [1, 0, 0, 1, 420, 100],
      },
    ]

    const lines = buildLinesFromSpans(mockSpans)
    expect(lines.length).toBe(1)
    expect(lines[0].segments).toBeDefined()
    expect(lines[0].segments?.length).toBe(2)
    expect(lines[0].segments?.[0].text).toBe('Lead Data Scientist')
    expect(lines[0].segments?.[1].text).toBe('Feb 2021 - Present')
    expect(lines[0].segments?.[1].isRightAligned).toBe(true)
  })

  it('tokenizes skills respecting nested parentheses and brackets', () => {
    const raw = 'Python (NumPy, Pandas, Scikit-Learn), Gaussian 16, UV-Vis Spectroscopy, React (Next.js, Redux)'
    const tokens = tokenizeSkillString(raw)

    expect(tokens).toEqual([
      'Python (NumPy, Pandas, Scikit-Learn)',
      'Gaussian 16',
      'UV-Vis Spectroscopy',
      'React (Next.js, Redux)',
    ])
  })

  it('extracts table/grid-based education rows cleanly', () => {
    const mockSpans: RawTextSpan[] = [
      {
        id: 'e1',
        text: 'M.Sc. Industrial Chemistry | Central University of Gujarat | 2022 - 2024 | 8.74 CGPA',
        page: 1,
        x: 50,
        y: 100,
        width: 500,
        height: 10,
        fontSize: 10,
        fontWeight: 400,
        isBold: false,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 100],
      },
      {
        id: 'e2',
        text: 'B.Sc. Chemistry | St. Xavier College | 2019 - 2022 | 82.5%',
        page: 1,
        x: 50,
        y: 120,
        width: 480,
        height: 10,
        fontSize: 10,
        fontWeight: 400,
        isBold: false,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 120],
      },
    ]

    const lines = buildLinesFromSpans(mockSpans)
    const { lines: styledLines } = analyzeTypography(lines)
    const blocks = buildBlocksFromColumns([{ id: 'c1', page: 1, minX: 50, maxX: 550, lines: styledLines }])
    const eduItems = extractEducation({
      key: 'education',
      rawHeading: 'EDUCATION',
      headingBlock: blocks[0],
      contentBlocks: blocks,
    })

    expect(eduItems.length).toBe(2)
    expect(eduItems[0].degree).toContain('M.Sc. Industrial Chemistry')
    expect(eduItems[0].institution).toContain('Central University of Gujarat')
    expect(eduItems[0].startDate).toBe('2022')
    expect(eduItems[0].endDate).toBe('2024')
    expect(eduItems[0].score).toContain('8.74 CGPA')

    expect(eduItems[1].degree).toContain('B.Sc. Chemistry')
    expect(eduItems[1].institution).toContain('St. Xavier College')
    expect(eduItems[1].score).toContain('82.5%')
  })

  it('performs sanity validation and anomaly corrections', () => {
    // 1. Name cleaning
    expect(cleanCandidateName('VAISHALI SHARMA RESUME')).toBe('Vaishali Sharma')
    expect(cleanCandidateName('Page 1 of 2 John Doe')).toBe('John Doe')

    // 2. URL sanitization
    expect(sanitizeUrl('linkedin.com/in/johndoe')).toBe('https://linkedin.com/in/johndoe')

    // 3. Swapped date range anomaly correction
    const swapped = validateDateRangeOrder('2024-05', '2021-08')
    expect(swapped.start).toBe('2021-08')
    expect(swapped.end).toBe('2024-05')

    // 4. Complete content audit
    const mockContent: ResumeContent = {
      basics: {
        name: 'JOHN DOE RESUME',
        label: 'Developer',
        image: '',
        email: 'JOHN@EXAMPLE.COM',
        phone: '+1 (555) 123-4567 ext 88',
        url: 'johndoe.dev',
        summary: 'Experienced developer',
        location: { city: 'New York', region: 'NY' },
        profiles: [{ id: 'p1', network: 'GitHub', username: 'johndoe', url: 'github.com/johndoe' }],
      },
      work: [
        {
          id: 'w1',
          name: 'Acme',
          position: 'Engineer',
          location: 'NYC',
          url: 'acme.com',
          startDate: '2023-01',
          endDate: '2020-01',
          summary: '',
          highlights: ['Built apps'],
        },
      ],
      education: [],
      projects: [],
      skills: [],
      languages: [],
      awards: [],
      certificates: [],
      publications: [],
      interests: [],
      references: [],
      volunteer: [],
      custom: [],
    }

    const audited = auditAndSanitizeResumeContent(mockContent)
    expect(audited.basics.name).toBe('John Doe')
    expect(audited.basics.email).toBe('john@example.com')
    expect(audited.basics.url).toBe('https://johndoe.dev')
    expect(audited.basics.profiles[0].url).toBe('https://github.com/johndoe')
    expect(audited.work[0].startDate).toBe('2020-01')
    expect(audited.work[0].endDate).toBe('2023-01')
    expect(audited.work[0].url).toBe('https://acme.com')
  })

  it('normalizes date ranges accurately', () => {
    const range1 = parseDateRange('May 2023 - July 2024')
    expect(range1?.start).toBe('2023-05')
    expect(range1?.end).toBe('2024-07')
    expect(range1?.isCurrent).toBe(false)

    const range2 = parseDateRange('2022 - Present')
    expect(range2?.start).toBe('2022')
    expect(range2?.end).toBeNull()
    expect(range2?.isCurrent).toBe(true)
  })

  it('does not consider header or name as sections, and recognizes rank 3 font size as section headings', () => {
    const multiTierSpans: RawTextSpan[] = [
      {
        id: 's0',
        text: 'CURRICULUM VITAE',
        page: 1,
        x: 200,
        y: 20,
        width: 200,
        height: 22,
        fontSize: 22,
        fontWeight: 700,
        isBold: true,
        isItalic: false,
        transform: [1, 0, 0, 1, 200, 20],
      },
      {
        id: 's1',
        text: 'VAISHALI SHARMA',
        page: 1,
        x: 50,
        y: 50,
        width: 220,
        height: 18,
        fontSize: 18,
        fontWeight: 700,
        isBold: true,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 50],
      },
      {
        id: 's2',
        text: 'vaishali@example.com | +91 9876543210',
        page: 1,
        x: 50,
        y: 75,
        width: 250,
        height: 10,
        fontSize: 10,
        fontWeight: 400,
        isBold: false,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 75],
      },
      {
        id: 's3',
        text: 'EDUCATION',
        page: 1,
        x: 50,
        y: 110,
        width: 100,
        height: 14,
        fontSize: 14,
        fontWeight: 700,
        isBold: true,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 110],
      },
      {
        id: 's4',
        text: 'M.Sc. Industrial Chemistry, Central University of Gujarat',
        page: 1,
        x: 50,
        y: 130,
        width: 320,
        height: 11,
        fontSize: 11,
        fontWeight: 700,
        isBold: true,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 130],
      },
      {
        id: 's5',
        text: 'Grade: 8.74 CGPA',
        page: 1,
        x: 50,
        y: 145,
        width: 150,
        height: 10,
        fontSize: 10,
        fontWeight: 400,
        isBold: false,
        isItalic: false,
        transform: [1, 0, 0, 1, 50, 145],
      },
    ]

    const lines = buildLinesFromSpans(multiTierSpans)
    const { lines: styledLines } = analyzeTypography(lines)
    const columns = detectLayoutColumns(styledLines)
    const blocks = buildBlocksFromColumns(columns)
    const sections = detectSections(blocks)

    expect(styledLines[0].style.relativeLevel).toBe(6)
    expect(styledLines[1].style.relativeLevel).toBe(5)
    expect(styledLines[3].style.relativeLevel).toBe(4)
    expect(styledLines[4].style.relativeLevel).toBe(3)
    expect(styledLines[5].style.relativeLevel).toBe(2)

    const sectionKeys = sections.map((s) => s.key)
    expect(sectionKeys).not.toContain('curriculum vitae')
    expect(sectionKeys).not.toContain('custom:CURRICULUM VITAE')
    expect(sectionKeys).not.toContain('custom:VAISHALI SHARMA')
    expect(sections.length).toBe(1)
    expect(sections[0].key).toBe('education')
  })
})
