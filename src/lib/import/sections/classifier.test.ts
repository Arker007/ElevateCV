import { describe, it, expect } from 'vitest'
import { scoreHeadingCandidate, segmentSections } from './classifier'
import type { LayoutBlock, LayoutDocument } from '../domain/types'

describe('Section Classifier (Multi-Signal)', () => {
  it('classifies standard section headers correctly', () => {
    const mockBlock: LayoutBlock = {
      id: 'b1',
      kind: 'heading',
      lines: [
        {
          id: 'l1',
          text: 'WORK EXPERIENCE',
          items: [],
          pageNumber: 1,
          fontSize: 14,
          isBold: true,
          isUpper: true,
          x: 50,
          top: 100,
          width: 150,
          height: 16,
        },
      ],
      text: 'WORK EXPERIENCE',
      pageNumber: 1,
      regionKind: 'main',
      sourceItemIds: ['i1'],
      x: 50,
      top: 100,
      width: 150,
      height: 16,
    }

    const score = scoreHeadingCandidate(mockBlock, 10)
    expect(score).toBeDefined()
    expect(score?.canonicalKey).toBe('work')
    expect(score?.confidence).toBeGreaterThanOrEqual(0.7)
  })

  it('captures novel unrecognized headers as custom sections losslessly', () => {
    const novelBlock: LayoutBlock = {
      id: 'b2',
      kind: 'heading',
      lines: [
        {
          id: 'l2',
          text: 'CLINICAL ROTATIONS & INTERNSHIPS',
          items: [],
          pageNumber: 1,
          fontSize: 14,
          isBold: true,
          isUpper: true,
          x: 50,
          top: 300,
          width: 250,
          height: 16,
        },
      ],
      text: 'CLINICAL ROTATIONS & INTERNSHIPS',
      pageNumber: 1,
      regionKind: 'main',
      sourceItemIds: ['i2'],
      x: 50,
      top: 300,
      width: 250,
      height: 16,
    }

    const score = scoreHeadingCandidate(novelBlock, 10)
    expect(score).toBeDefined()
    expect(score?.canonicalKey).toBe('custom:CLINICAL ROTATIONS & INTERNSHIPS')
    expect(score?.title).toBe('CLINICAL ROTATIONS & INTERNSHIPS')
  })

  it('segments a LayoutDocument into SectionBlocks cleanly', () => {
    const mockLayoutDoc: LayoutDocument = {
      pages: [],
      bodyFontSize: 10,
      lineGap: 13,
      allBlocks: [
        {
          id: 'b_hdr',
          kind: 'paragraph',
          lines: [],
          text: 'John Doe | john@example.com',
          pageNumber: 1,
          regionKind: 'header',
          sourceItemIds: ['i0'],
          x: 50,
          top: 40,
          width: 300,
          height: 20,
        },
        {
          id: 'b_work_head',
          kind: 'heading',
          lines: [{ id: 'l1', text: 'EXPERIENCE', items: [], pageNumber: 1, fontSize: 14, isBold: true, isUpper: true, x: 50, top: 100, width: 100, height: 16 }],
          text: 'EXPERIENCE',
          pageNumber: 1,
          regionKind: 'main',
          sourceItemIds: ['i1'],
          x: 50,
          top: 100,
          width: 100,
          height: 16,
        },
        {
          id: 'b_work_body',
          kind: 'paragraph',
          lines: [],
          text: 'Software Engineer at Acme Corp (2020 - Present)',
          pageNumber: 1,
          regionKind: 'main',
          sourceItemIds: ['i2'],
          x: 50,
          top: 125,
          width: 300,
          height: 30,
        },
      ],
    }

    const sectionDoc = segmentSections(mockLayoutDoc)
    expect(sectionDoc.sections.length).toBeGreaterThanOrEqual(2)

    const workSec = sectionDoc.sections.find((s) => s.canonicalKey === 'work')
    expect(workSec).toBeDefined()
    expect(workSec?.blocks[0].text).toContain('Software Engineer')
  })
})
