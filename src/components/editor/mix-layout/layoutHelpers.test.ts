import { describe, it, expect } from 'vitest'
import {
  deriveInitialBlocks,
  syncMetadataLayoutBlocks,
  buildMixRows,
  PHOTO_LAYOUT_BLOCKS,
} from './layoutHelpers'
import { LayoutBlock } from './types'
import type { Metadata } from '@/core/types/document'

describe('layoutHelpers', () => {
  it('buildMixRows correctly splits alternating sections', () => {
    const blocks: LayoutBlock[] = [
      { id: 'header', type: 'HEADER', title: 'Header', layoutSpan: 1, targetColumn: 'FULL' },
      { id: 's1', type: 'SECTION', title: 'S1', layoutSpan: 2, targetColumn: 'LEFT' },
      { id: 's2', type: 'SECTION', title: 'S2', layoutSpan: 2, targetColumn: 'RIGHT' },
      { id: 's3', type: 'SECTION', title: 'S3', layoutSpan: 1, targetColumn: 'FULL' },
    ]
    const rows = buildMixRows(blocks)
    expect(rows).toHaveLength(2)
    expect(rows[0].type).toBe('SPLIT')
    expect(rows[0].leftBlock?.id).toBe('s1')
    expect(rows[0].rightBlock?.id).toBe('s2')
    expect(rows[1].type).toBe('FULL')
    expect(rows[1].fullBlock?.id).toBe('s3')
  })

  it('syncMetadataLayoutBlocks assigns main and aside properly based on sidebar pos', () => {
    const m: Metadata = {
      layout: {
        sidebar: 'left',
        main: [],
        aside: [],
        pageBreaks: [],
        mixBlocks: [],
        columns: 'mix',
        headerPosition: 'TOP',
      },
      theme: { background: '#ffffff', text: '#000000', sidebar: '#ffffff', sidebarText: '#000000', accent: '#000000' }
    } as unknown as Metadata

    const blocks: LayoutBlock[] = [
      { id: 's1', type: 'SECTION', title: 'S1', layoutSpan: 2, targetColumn: 'LEFT' },
      { id: 's2', type: 'SECTION', title: 'S2', layoutSpan: 2, targetColumn: 'RIGHT' },
      { id: 'pb1', type: 'PAGE_BREAK', title: 'PAGE_BREAK', layoutSpan: 1, targetColumn: 'FULL' }
    ]

    syncMetadataLayoutBlocks(m, blocks)

    // since sidebar is 'left', LEFT goes to aside, RIGHT goes to main
    expect(m.layout.aside).toEqual(['s1'])
    expect(m.layout.main).toEqual(['s2'])
    expect(m.layout.pageBreaks).toEqual(['pb1'])
  })

  it('deriveInitialBlocks uses existing mixBlocks if present', () => {
    const layout = {
      mixBlocks: [
        { id: 'custom', type: 'SECTION', title: 'Custom', layoutSpan: 2, targetColumn: 'RIGHT' }
      ]
    }
    const doc = { metadata: { layout } } as any
    const blocks = deriveInitialBlocks(layout as any, 'MIX', 'TOP', doc)
    expect(blocks).toHaveLength(1)
    expect(blocks[0].id).toBe('custom')
  })
})
