import type {
  RawDocument,
  RawTextItem,
  LayoutLine,
  LayoutBlock,
  LayoutRegion,
  LayoutDocument,
  BlockKind,
  RegionKind,
} from '../domain/types'

const BULLET_REGEX = /^([•\-*‣◦▪]|\d+[\.\)])\s+/

/**
 * Builds a LayoutDocument from a RawDocument using Recursive XY-Cut region partitioning
 * and spatial baseline line/block clustering.
 */
export function buildLayoutDocument(rawDoc: RawDocument): LayoutDocument {
  const pageLayouts: LayoutDocument['pages'] = []
  const allBlocks: LayoutBlock[] = []
  let totalFontSizeSum = 0
  let totalFontSizeCount = 0

  for (const rawPage of rawDoc.pages) {
    const { items, pageNumber, height: pageHeight, width: pageWidth } = rawPage
    if (!items || items.length === 0) {
      pageLayouts.push({ pageNumber, regions: [] })
      continue
    }

    // 1. Group RawTextItems into LayoutLines by baseline y-coord clustering
    const lines = clusterItemsIntoLines(items, pageNumber)

    for (const l of lines) {
      totalFontSizeSum += l.fontSize
      totalFontSizeCount++
    }

    const avgFontSize = totalFontSizeCount > 0 ? totalFontSizeSum / totalFontSizeCount : 10

    // 2. Classify regions via XY-Cut projection
    const regions = segmentRegionsXYCut(lines, pageNumber, pageWidth, pageHeight, avgFontSize)

    pageLayouts.push({ pageNumber, regions })
    for (const reg of regions) {
      allBlocks.push(...reg.blocks)
    }
  }

  const bodyFontSize = totalFontSizeCount > 0 ? totalFontSizeSum / totalFontSizeCount : 10

  return {
    pages: pageLayouts,
    allBlocks,
    bodyFontSize: Math.round(bodyFontSize * 10) / 10,
    lineGap: Math.round(bodyFontSize * 1.3 * 10) / 10,
  }
}

/**
 * Groups raw text items into clean LayoutLines based on y-coordinate baselines.
 */
function clusterItemsIntoLines(items: RawTextItem[], pageNumber: number): LayoutLine[] {
  const sorted = [...items].sort((a, b) => a.top - b.top || a.x - b.x)
  const lineGroups: RawTextItem[][] = []

  for (const item of sorted) {
    let placed = false
    for (const group of lineGroups) {
      const targetTop = group[0].top
      const avgFontSize = group[0].fontSize
      if (Math.abs(item.top - targetTop) <= Math.max(3, avgFontSize * 0.4)) {
        // Prevent merging across columns by checking horizontal gap
        const lastItem = group[group.length - 1]
        const gap = item.x - (lastItem.x + lastItem.width)
        if (gap > Math.max(35, avgFontSize * 2.5)) {
          continue
        }
        group.push(item)
        placed = true
        break
      }
    }
    if (!placed) {
      lineGroups.push([item])
    }
  }

  let lineIdx = 0
  return lineGroups.map((group) => {
    group.sort((a, b) => a.x - b.x)

    let text = ''
    for (let i = 0; i < group.length; i++) {
      const curr = group[i]
      if (i > 0) {
        const prev = group[i - 1]
        const gap = curr.x - (prev.x + prev.width)
        if (gap > prev.fontSize * 0.25) {
          text += ' '
        }
      }
      text += curr.str
    }
    text = text.trim()

    const minX = Math.min(...group.map((i) => i.x))
    const minTop = Math.min(...group.map((i) => i.top))
    const maxRight = Math.max(...group.map((i) => i.x + i.width))
    const maxBottom = Math.max(...group.map((i) => i.top + i.height))
    const maxFontSize = Math.max(...group.map((i) => i.fontSize))
    const isBold = group.some((i) => i.isBold)
    const isUpper = text.length > 3 && text === text.toUpperCase()

    return {
      id: `p${pageNumber}_line${lineIdx++}`,
      text,
      items: group,
      pageNumber,
      fontSize: maxFontSize,
      isBold,
      isUpper,
      x: Math.round(minX * 10) / 10,
      top: Math.round(minTop * 10) / 10,
      width: Math.round((maxRight - minX) * 10) / 10,
      height: Math.round((maxBottom - minTop) * 10) / 10,
    }
  })
}

/**
 * Recursive XY-Cut partition into header, main, aside, and footer regions.
 */
function segmentRegionsXYCut(
  lines: LayoutLine[],
  pageNumber: number,
  pageWidth: number,
  pageHeight: number,
  bodyFontSize: number
): LayoutRegion[] {
  const regions: LayoutRegion[] = []

  const headerLines: LayoutLine[] = []
  const bodyLines: LayoutLine[] = []
  const footerLines: LayoutLine[] = []

  const headerCutoff = pageHeight * 0.22
  const footerCutoff = pageHeight * 0.88

  for (const l of lines) {
    const isPageNum = /^(page\s*\d+|\d+\s*\/\s*\d+|[-•·—–]\s*\d+\s*[-•·—–])$/i.test(l.text)
    if (l.top >= footerCutoff || (l.top >= pageHeight * 0.8 && isPageNum)) {
      footerLines.push(l)
    } else if (pageNumber === 1 && l.top < headerCutoff && isHeaderCandidateLine(l, bodyFontSize)) {
      headerLines.push(l)
    } else {
      bodyLines.push(l)
    }
  }

  if (headerLines.length > 0) {
    regions.push({
      id: `p${pageNumber}_reg_header`,
      kind: 'header',
      pageNumber,
      x: 0,
      top: 0,
      width: pageWidth,
      height: headerCutoff,
      blocks: groupLinesIntoBlocks(headerLines, pageNumber, 'header', bodyFontSize),
    })
  }

  if (bodyLines.length > 0) {
    const gutterX = detectVerticalGutterXCut(bodyLines, pageWidth)

    if (gutterX !== null) {
      const leftLines = bodyLines.filter((l) => l.x < gutterX)
      const rightLines = bodyLines.filter((l) => l.x >= gutterX)

      const leftWidth = Math.max(1, ...leftLines.map((l) => l.width))
      const rightWidth = Math.max(1, ...rightLines.map((l) => l.width))
      const leftIsMain = leftWidth >= rightWidth

      if (leftLines.length > 0) {
        regions.push({
          id: `p${pageNumber}_reg_body_left`,
          kind: leftIsMain ? 'main' : 'aside',
          pageNumber,
          x: 0,
          top: headerCutoff,
          width: gutterX,
          height: footerCutoff - headerCutoff,
          blocks: groupLinesIntoBlocks(
            leftLines,
            pageNumber,
            leftIsMain ? 'main' : 'aside',
            bodyFontSize
          ),
        })
      }

      if (rightLines.length > 0) {
        regions.push({
          id: `p${pageNumber}_reg_body_right`,
          kind: leftIsMain ? 'aside' : 'main',
          pageNumber,
          x: gutterX,
          top: headerCutoff,
          width: pageWidth - gutterX,
          height: footerCutoff - headerCutoff,
          blocks: groupLinesIntoBlocks(
            rightLines,
            pageNumber,
            leftIsMain ? 'aside' : 'main',
            bodyFontSize
          ),
        })
      }
    } else {
      regions.push({
        id: `p${pageNumber}_reg_body_single`,
        kind: 'main',
        pageNumber,
        x: 0,
        top: headerCutoff,
        width: pageWidth,
        height: footerCutoff - headerCutoff,
        blocks: groupLinesIntoBlocks(bodyLines, pageNumber, 'main', bodyFontSize),
      })
    }
  }

  if (footerLines.length > 0) {
    regions.push({
      id: `p${pageNumber}_reg_footer`,
      kind: 'footer',
      pageNumber,
      x: 0,
      top: footerCutoff,
      width: pageWidth,
      height: pageHeight - footerCutoff,
      blocks: groupLinesIntoBlocks(footerLines, pageNumber, 'footer', bodyFontSize),
    })
  }

  return regions
}

function isHeaderCandidateLine(line: LayoutLine, bodyFontSize: number): boolean {
  if (line.fontSize >= bodyFontSize * 1.15) return true
  if (/@|http|linkedin|github|phone|\+?\d[\d\s\-\(\)]{8,}/i.test(line.text)) return true
  return false
}

function detectVerticalGutterXCut(lines: LayoutLine[], pageWidth: number): number | null {
  const minGutterX = pageWidth * 0.25
  const maxGutterX = pageWidth * 0.72
  const step = 8
  let bestGutterX: number | null = null
  let maxClearence = -1

  for (let x = minGutterX; x <= maxGutterX; x += step) {
    const channelWidth = 16
    let straddleCount = 0

    for (const l of lines) {
      if (l.x < x && l.x + l.width > x + channelWidth) {
        if (l.width < pageWidth * 0.8) {
          straddleCount++
        }
      }
    }

    if (straddleCount === 0) {
      const clearance = x
      if (clearance > maxClearence) {
        maxClearence = clearance
        bestGutterX = x + channelWidth / 2
      }
    }
  }

  if (bestGutterX !== null) {
    const leftCount = lines.filter((l) => l.x + l.width <= bestGutterX! + 10).length
    const rightCount = lines.filter((l) => l.x >= bestGutterX! - 10).length
    if (leftCount >= 3 && rightCount >= 3) {
      return bestGutterX
    }
  }

  return null
}

function groupLinesIntoBlocks(
  lines: LayoutLine[],
  pageNumber: number,
  regionKind: RegionKind,
  bodyFontSize: number
): LayoutBlock[] {
  if (lines.length === 0) return []

  const sortedLines = [...lines].sort((a, b) => a.top - b.top || a.x - b.x)
  const blockGroups: LayoutLine[][] = []
  let currentGroup: LayoutLine[] = [sortedLines[0]]

  for (let i = 1; i < sortedLines.length; i++) {
    const prev = sortedLines[i - 1]
    const curr = sortedLines[i]

    const verticalGap = curr.top - (prev.top + prev.height)
    const isBullet = BULLET_REGEX.test(curr.text)
    const isHeading = curr.fontSize >= bodyFontSize * 1.15 || (curr.isBold && curr.text.length < 45)

    if (isHeading || isBullet || verticalGap > Math.max(6, bodyFontSize * 1.4)) {
      blockGroups.push(currentGroup)
      currentGroup = [curr]
    } else {
      currentGroup.push(curr)
    }
  }
  if (currentGroup.length > 0) {
    blockGroups.push(currentGroup)
  }

  let blockIdx = 0
  return blockGroups.map((group) => {
    const minX = Math.min(...group.map((l) => l.x))
    const minTop = Math.min(...group.map((l) => l.top))
    const maxRight = Math.max(...group.map((l) => l.x + l.width))
    const maxBottom = Math.max(...group.map((l) => l.top + l.height))
    const fullText = group.map((l) => l.text).join('\n')
    const firstLine = group[0]

    let kind: BlockKind = 'paragraph'
    if (firstLine.fontSize >= bodyFontSize * 1.15 || (firstLine.isBold && firstLine.text.length < 45)) {
      kind = 'heading'
    } else if (BULLET_REGEX.test(firstLine.text)) {
      kind = group.length > 1 ? 'bullet-list' : 'list-item'
    }

    const sourceItemIds = group.flatMap((l) => l.items.map((it) => it.id))

    return {
      id: `p${pageNumber}_blk${blockIdx++}`,
      kind,
      lines: group,
      text: fullText,
      pageNumber,
      regionKind,
      sourceItemIds,
      x: Math.round(minX * 10) / 10,
      top: Math.round(minTop * 10) / 10,
      width: Math.round((maxRight - minX) * 10) / 10,
      height: Math.round((maxBottom - minTop) * 10) / 10,
    }
  })
}
