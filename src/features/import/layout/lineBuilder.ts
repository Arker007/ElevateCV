import { RawTextSpan } from '../domain/spans'
import { ReconstructedLine, StyleFingerprint, CapitalizationType, LineSegment } from '../domain/typography'

function getCapitalization(text: string): CapitalizationType {
  const trimmed = text.trim()
  if (!trimmed) return 'mixed'
  if (trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed)) return 'upper'
  if (trimmed === trimmed.toLowerCase() && /[a-z]/.test(trimmed)) return 'lower'

  const words = trimmed.split(/\s+/)
  const isTitle = words.every((w) => !w || w[0] === w[0].toUpperCase())
  if (isTitle && words.length > 0) return 'title'

  return 'sentence'
}

/**
 * Splits spans on the same baseline into distinct semantic LineSegments
 * by detecting horizontal gaps exceeding local font-proportional tab thresholds.
 */
export function segmentLineSpans(
  spans: RawTextSpan[],
  columnWidth: number = 600
): LineSegment[] {
  if (spans.length === 0) return []

  // Sort spans strictly left-to-right
  const sorted = [...spans].sort((a, b) => a.x - b.x)

  const segmentGroups: RawTextSpan[][] = []
  let currentGroup: RawTextSpan[] = []

  for (let i = 0; i < sorted.length; i++) {
    const span = sorted[i]

    if (i > 0) {
      const prevSpan = sorted[i - 1]
      const horizontalGap = span.x - (prevSpan.x + prevSpan.width)

      // Dynamic Tab Stop: A gap > 2.2x font size OR > 22pt indicates an inline column break
      const isLargeGap = horizontalGap > Math.max(22.0, span.fontSize * 2.2)

      if (isLargeGap) {
        if (currentGroup.length > 0) {
          segmentGroups.push(currentGroup)
          currentGroup = []
        }
      }
    }

    currentGroup.push(span)
  }

  if (currentGroup.length > 0) {
    segmentGroups.push(currentGroup)
  }

  // Convert span groups into structured LineSegment instances
  return segmentGroups.map((group) => {
    let text = ''
    let minX = Infinity
    let maxX = -Infinity

    for (let j = 0; j < group.length; j++) {
      const s = group[j]
      if (j > 0) {
        const prev = group[j - 1]
        if (s.x - (prev.x + prev.width) > s.fontSize * 0.2) {
          text += ' '
        }
      }
      text += s.text
      if (s.x < minX) minX = s.x
      if (s.x + s.width > maxX) maxX = s.x + s.width
    }

    const isRightAligned = minX > columnWidth * 0.55

    return {
      text: text.trim(),
      x: minX,
      width: Math.max(0, maxX - minX),
      isRightAligned,
      spans: group,
    }
  })
}

export function buildLinesFromSpans(spans: RawTextSpan[]): ReconstructedLine[] {
  if (spans.length === 0) return []

  // Group spans by page
  const pageMap = new Map<number, RawTextSpan[]>()
  for (const span of spans) {
    const list = pageMap.get(span.page) || []
    list.push(span)
    pageMap.set(span.page, list)
  }

  const resultLines: ReconstructedLine[] = []

  for (const [page, pageSpans] of pageMap.entries()) {
    let pageMinX = Infinity
    let pageMaxX = -Infinity
    for (const s of pageSpans) {
      pageMinX = Math.min(pageMinX, s.x)
      pageMaxX = Math.max(pageMaxX, s.x + s.width)
    }
    const pageWidth = Math.max(1, pageMaxX - pageMinX)

    // Sort spans top-to-bottom, left-to-right
    const sorted = [...pageSpans].sort((a, b) => {
      const yDiff = a.y - b.y
      if (Math.abs(yDiff) > 3.0) return yDiff
      return a.x - b.x
    })

    const lineClusters: RawTextSpan[][] = []

    for (const span of sorted) {
      let placed = false
      for (const cluster of lineClusters) {
        const anchor = cluster[0]
        // Baseline alignment tolerance
        const yTolerance = Math.min(span.height, anchor.height) * 0.45
        if (Math.abs(span.y - anchor.y) <= Math.max(yTolerance, 3.5)) {
          cluster.push(span)
          placed = true
          break
        }
      }
      if (!placed) {
        lineClusters.push([span])
      }
    }

    // Build ReconstructedLine objects
    let lineIdx = 0
    for (const cluster of lineClusters) {
      cluster.sort((a, b) => a.x - b.x)

      let text = ''
      let minX = Infinity
      let minY = Infinity
      let maxX = -Infinity
      let maxY = -Infinity

      let dominantFont = cluster[0].fontSize
      let isBold = false
      let isItalic = false

      for (let i = 0; i < cluster.length; i++) {
        const span = cluster[i]
        if (i > 0) {
          const prev = cluster[i - 1]
          const gap = span.x - (prev.x + prev.width)
          if (gap > span.fontSize * 0.2) {
            text += ' '
          }
        }

        text += span.text
        minX = Math.min(minX, span.x)
        minY = Math.min(minY, span.y)
        maxX = Math.max(maxX, span.x + span.width)
        maxY = Math.max(maxY, span.y + span.height)

        if (span.isBold) isBold = true
        if (span.isItalic) isItalic = true
        dominantFont = Math.max(dominantFont, span.fontSize)
      }

      // Compute dynamic line segments using dynamic inline gap detector
      const segments = segmentLineSpans(cluster, pageWidth)

      const style: StyleFingerprint = {
        styleId: 'pending',
        fontSize: dominantFont,
        fontWeight: isBold ? 700 : 400,
        isBold,
        isItalic,
        relativeLevel: 1,
        capitalization: getCapitalization(text),
        alignment: 'left',
        indentation: minX,
        spacingBefore: 0,
        spacingAfter: 0,
      }

      resultLines.push({
        id: `line_p${page}_${lineIdx++}`,
        page,
        text: text.trim(),
        spans: cluster,
        segments: segments.length > 1 ? segments : undefined,
        boundingBox: {
          x: minX,
          y: minY,
          width: Math.max(0, maxX - minX),
          height: Math.max(0, maxY - minY),
        },
        style,
      })
    }
  }

  return resultLines
}
