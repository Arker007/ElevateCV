import { LayoutBlock, LayoutModeType, HeaderPositionType, TargetColumnType } from './types'
import { BODY_SECTION_KEYS, sectionLabel, resolveOrder } from '@/core/sections'
import type { ResumeDocument, Metadata } from '@/core/types/document'

export const PHOTO_LAYOUT_BLOCKS = (doc: ResumeDocument): LayoutBlock[] => {
  const customBlocks: LayoutBlock[] = (doc?.content?.custom || []).map((c) => ({
    id: `custom_${c.id}`,
    type: 'SECTION' as const,
    title: c.name || 'Custom Section',
    layoutSpan: 1 as const,
    targetColumn: 'FULL' as const,
  }))

  const base: LayoutBlock[] = [
    { id: 'header', type: 'HEADER', title: 'Personal Details', layoutSpan: 1, targetColumn: 'FULL' },
    { id: 'summary', type: 'SECTION', title: sectionLabel('summary', doc), layoutSpan: 1, targetColumn: 'FULL' },
    { id: 'skills', type: 'SECTION', title: sectionLabel('skills', doc) || 'Technical Skills', layoutSpan: 2, targetColumn: 'LEFT' },
    { id: 'interests', type: 'SECTION', title: sectionLabel('interests', doc) || 'Interests', layoutSpan: 2, targetColumn: 'RIGHT' },
    { id: 'projects', type: 'SECTION', title: sectionLabel('projects', doc) || 'Projects', layoutSpan: 1, targetColumn: 'FULL' },
    { id: 'certificates', type: 'SECTION', title: sectionLabel('certificates', doc) || 'Certificates', layoutSpan: 2, targetColumn: 'LEFT' },
    { id: 'languages', type: 'SECTION', title: sectionLabel('languages', doc), layoutSpan: 2, targetColumn: 'RIGHT' },
    { id: 'education', type: 'SECTION', title: sectionLabel('education', doc), layoutSpan: 1, targetColumn: 'FULL' },
    { id: 'work', type: 'SECTION', title: sectionLabel('work', doc) || 'Work Experience', layoutSpan: 2, targetColumn: 'LEFT' },
    { id: 'awards', type: 'SECTION', title: sectionLabel('awards', doc) || 'Honors & Awards', layoutSpan: 2, targetColumn: 'RIGHT' },
    ...customBlocks,
    { id: 'page-break-default', type: 'PAGE_BREAK', title: 'Page break', layoutSpan: 1, targetColumn: 'FULL' },
  ]

  const hidden = new Set(doc?.metadata?.layout?.hidden || [])
  return base.filter((b) => !hidden.has(b.id))
}

export function deriveInitialBlocks(
  layout: Metadata['layout'],
  mode: LayoutModeType,
  headerPos: HeaderPositionType,
  doc: ResumeDocument
): LayoutBlock[] {
  const isAsideLeft = layout.sidebar === 'left'

  // Safe fallback wrapper for document and layout (useful for testing with partial mock data)
  const safeLayout = {
    main: layout.main || [],
    aside: layout.aside || [],
    hidden: layout.hidden || [],
    columns: layout.columns,
    sidebar: layout.sidebar,
    mixBlocks: layout.mixBlocks,
    pageBreaks: layout.pageBreaks,
  }
  const safeDoc = {
    ...doc,
    metadata: {
      ...(doc?.metadata || {}),
      layout: safeLayout,
    },
    content: {
      basics: {},
      custom: [],
      ...(doc?.content || {}),
    },
  } as unknown as ResumeDocument

  // Resolve current active/visible sections using resolveOrder
  const { main, aside } = resolveOrder(safeDoc, { includeEmpty: true })
  const activeKeys = new Set([...main, ...aside])

  let baseBlocks: LayoutBlock[] = []

  if (layout.mixBlocks && layout.mixBlocks.length > 0) {
    // 1. Map existing mixBlocks
    baseBlocks = layout.mixBlocks.map((b) => {
      let col = (b.targetColumn || 'FULL') as TargetColumnType
      if (mode === 'TWO_COLUMN' && b.type === 'SECTION') {
        if (aside.includes(b.id)) {
          col = isAsideLeft ? 'LEFT' : 'RIGHT'
        } else if (main.includes(b.id)) {
          col = isAsideLeft ? 'RIGHT' : 'LEFT'
        }
      } else if (mode === 'ONE_COLUMN') {
        col = 'FULL'
      }
      return {
        id: b.id,
        type: b.type as 'SECTION' | 'PAGE_BREAK' | 'HEADER',
        title: b.title || (b.id === 'header' ? 'Personal Details' : sectionLabel(b.id, doc)),
        layoutSpan: b.layoutSpan as 1 | 2,
        targetColumn: col,
        sectionKey: b.type === 'SECTION' ? b.id : undefined,
      }
    })

    // 2. Filter out any SECTION blocks that are hidden or removed
    const hiddenSet = new Set(layout.hidden || [])
    baseBlocks = baseBlocks.filter((b) => {
      if (b.type !== 'SECTION') return true
      return !hiddenSet.has(b.id)
    })
  } else {
    // Build default list from active sections
    baseBlocks = [
      {
        id: 'header',
        type: 'HEADER',
        title: 'Personal Details',
        layoutSpan: headerPos === 'TOP' ? 1 : 2,
        targetColumn: headerPos === 'TOP' ? 'FULL' : headerPos === 'LEFT' ? 'LEFT' : 'RIGHT',
      },
    ]

    const allActive = [...main, ...aside]
    allActive.forEach((key) => {
      const isAside = aside.includes(key)
      baseBlocks.push({
        id: key,
        type: 'SECTION',
        title: sectionLabel(key, doc),
        layoutSpan: mode === 'ONE_COLUMN' ? 1 : isAside ? 2 : 1,
        targetColumn: mode === 'ONE_COLUMN' ? 'FULL' : isAside ? (isAsideLeft ? 'LEFT' : 'RIGHT') : (isAsideLeft ? 'RIGHT' : 'LEFT'),
        sectionKey: key,
      })
    })

    if (layout.pageBreaks && layout.pageBreaks.length > 0) {
      layout.pageBreaks.forEach((pbKey, i) => {
        baseBlocks.push({
          id: pbKey,
          type: 'PAGE_BREAK',
          title: 'Page break',
          layoutSpan: 1,
          targetColumn: 'FULL',
        })
      })
    } else {
      baseBlocks.push({
        id: 'page-break-default',
        type: 'PAGE_BREAK',
        title: 'Page break',
        layoutSpan: 1,
        targetColumn: 'FULL',
      })
    }
  }

  // 3. For any active section that is NOT in baseBlocks, append it
  const existingSectionIds = new Set(baseBlocks.filter((b) => b.type === 'SECTION').map((b) => b.id))
  const allActive = [...main, ...aside]

  allActive.forEach((key) => {
    if (!existingSectionIds.has(key)) {
      const isAside = aside.includes(key)
      baseBlocks.push({
        id: key,
        type: 'SECTION',
        title: sectionLabel(key, doc),
        layoutSpan: mode === 'ONE_COLUMN' ? 1 : isAside ? 2 : 1,
        targetColumn: mode === 'ONE_COLUMN' ? 'FULL' : isAside ? (isAsideLeft ? 'LEFT' : 'RIGHT') : (isAsideLeft ? 'RIGHT' : 'LEFT'),
        sectionKey: key,
      })
      existingSectionIds.add(key)
    }
  })

  return baseBlocks
}

export function syncMetadataLayoutBlocks(
  m: Metadata,
  nextBlocks: LayoutBlock[]
) {
  m.layout.mixBlocks = nextBlocks.map((b) => ({
    id: b.id,
    type: b.type,
    title: b.title,
    layoutSpan: b.layoutSpan,
    targetColumn: b.targetColumn,
  }))

  const main: string[] = []
  const aside: string[] = []
  const breaks: string[] = []
  const pageBreakPins: Array<{ section: string; itemId?: string }> = []

  const isAsideLeft = m.layout.sidebar === 'left'

  nextBlocks.forEach((b, idx) => {
    if (b.type === 'PAGE_BREAK') {
      breaks.push(b.id)
      for (let j = idx + 1; j < nextBlocks.length; j++) {
        if (nextBlocks[j].type === 'SECTION') {
          const nextSecId = nextBlocks[j].id
          breaks.push(nextSecId)
          pageBreakPins.push({ section: nextSecId })
          break
        }
      }
    } else if (b.type === 'SECTION') {
      if (b.targetColumn === 'RIGHT') {
        if (isAsideLeft) {
          main.push(b.id)
        } else {
          aside.push(b.id)
        }
      } else if (b.targetColumn === 'LEFT') {
        if (isAsideLeft) {
          aside.push(b.id)
        } else {
          main.push(b.id)
        }
      } else {
        main.push(b.id)
      }
    }
  })

  m.layout.main = main
  m.layout.aside = aside
  m.layout.pageBreaks = Array.from(new Set(breaks))
  if (m.page) {
    m.page.breaks = pageBreakPins
    if (pageBreakPins.length > 0) {
      m.page.autoFit = false
    }
  }
}

export function buildMixRows(blocks: LayoutBlock[]) {
  const sectionBlocks = blocks.filter((b) => b.id !== 'header')
  const rows: Array<{
    id: string
    type: 'FULL' | 'SPLIT'
    fullBlock?: LayoutBlock
    leftBlock?: LayoutBlock
    rightBlock?: LayoutBlock
    rowIndex: number
  }> = []

  let i = 0
  let rIdx = 0
  while (i < sectionBlocks.length) {
    const b = sectionBlocks[i]
    if (b.targetColumn === 'FULL' || b.type === 'PAGE_BREAK') {
      rows.push({
        id: `row-${b.id}`,
        type: 'FULL',
        fullBlock: b,
        rowIndex: rIdx++,
      })
      i++
    } else if (b.targetColumn === 'LEFT') {
      const leftBlock = b
      let rightBlock: LayoutBlock | undefined = undefined
      if (
        i + 1 < sectionBlocks.length &&
        sectionBlocks[i + 1].targetColumn === 'RIGHT'
      ) {
        rightBlock = sectionBlocks[i + 1]
        i += 2
      } else {
        i += 1
      }
      rows.push({
        id: `row-split-${leftBlock.id}-${rightBlock?.id || 'empty'}`,
        type: 'SPLIT',
        leftBlock,
        rightBlock,
        rowIndex: rIdx++,
      })
    } else {
      const rightBlock = b
      rows.push({
        id: `row-split-empty-${rightBlock.id}`,
        type: 'SPLIT',
        leftBlock: undefined,
        rightBlock,
        rowIndex: rIdx++,
      })
      i++
    }
  }
  return rows
}
