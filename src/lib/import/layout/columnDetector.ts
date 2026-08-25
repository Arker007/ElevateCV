import { RawTextSpan } from '../domain/spans'
import { ReconstructedLine } from '../domain/typography'

export interface LayoutColumn {
  id: string
  page: number
  minX: number
  maxX: number
  lines: ReconstructedLine[]
}

/**
 * Builds an X-axis spatial projection histogram to detect vertical gutters and
 * partitions raw spans into distinct columns prior to Y-coordinate sorting.
 */
export function partitionPageIntoColumns(spans: RawTextSpan[]): RawTextSpan[][] {
  if (spans.length === 0) return []

  // 1. Group spans by page to ensure multi-page documents are partitioned independently
  const pageMap = new Map<number, RawTextSpan[]>()
  for (const span of spans) {
    const list = pageMap.get(span.page) || []
    list.push(span)
    pageMap.set(span.page, list)
  }

  const allColumns: RawTextSpan[][] = []

  for (const [, pageSpans] of pageMap.entries()) {
    let minX = Infinity
    let maxX = -Infinity

    for (const span of pageSpans) {
      if (span.x < minX) minX = span.x
      if (span.x + span.width > maxX) maxX = span.x + span.width
    }

    const pageWidth = Math.max(1, maxX - minX)
    const BUCKET_COUNT = 150 // Discrete spatial buckets
    const bucketWidth = pageWidth / BUCKET_COUNT
    const density = new Float32Array(BUCKET_COUNT)

    // 2. Populate X-projection density histogram
    for (const span of pageSpans) {
      // Exclude full-width header/banner spans (e.g. Candidate Name at top) from gutter detection
      if (span.width > pageWidth * 0.75) continue

      const startBucket = Math.max(0, Math.min(BUCKET_COUNT - 1, Math.floor((span.x - minX) / bucketWidth)))
      const endBucket = Math.max(0, Math.min(BUCKET_COUNT - 1, Math.floor((span.x + span.width - minX) / bucketWidth)))

      for (let b = startBucket; b <= endBucket; b++) {
        density[b] += span.text.length
      }
    }

    // 3. Scan for continuous zero-density intervals (Gutters >= 18pt)
    const MIN_GUTTER_WIDTH = 18.0
    const minGutterBuckets = Math.max(2, Math.floor(MIN_GUTTER_WIDTH / bucketWidth))

    const gutterCutpoints: number[] = []
    let currentGutterStart = -1

    // Scan between 15% and 85% of content width to avoid false positive edge margins
    const scanStart = Math.floor(BUCKET_COUNT * 0.15)
    const scanEnd = Math.floor(BUCKET_COUNT * 0.85)

    for (let i = scanStart; i <= scanEnd; i++) {
      if (density[i] === 0) {
        if (currentGutterStart === -1) currentGutterStart = i
      } else {
        if (currentGutterStart !== -1) {
          const gutterLength = i - currentGutterStart
          if (gutterLength >= minGutterBuckets) {
            // Cut point in the center of the gutter
            const midGutterBucket = Math.floor(currentGutterStart + gutterLength / 2)
            gutterCutpoints.push(minX + midGutterBucket * bucketWidth)
          }
          currentGutterStart = -1
        }
      }
    }

    // 4. If no significant gutter is found, treat as single column
    if (gutterCutpoints.length === 0) {
      allColumns.push(pageSpans)
      continue
    }

    // 5. Partition spans into Column Bins according to cutpoints
    const sortedCuts = [...gutterCutpoints].sort((a, b) => a - b)
    const columnBins: RawTextSpan[][] = Array.from({ length: sortedCuts.length + 1 }, () => [])

    for (const span of pageSpans) {
      const spanMidX = span.x + span.width / 2
      let placed = false

      for (let c = 0; c < sortedCuts.length; c++) {
        if (spanMidX < sortedCuts[c]) {
          columnBins[c].push(span)
          placed = true
          break
        }
      }
      if (!placed) {
        columnBins[sortedCuts.length].push(span)
      }
    }

    // Add valid non-empty columns in left-to-right sequence
    for (const bin of columnBins) {
      if (bin.length > 0) {
        allColumns.push(bin)
      }
    }
  }

  return allColumns
}

export function detectLayoutColumns(lines: ReconstructedLine[]): LayoutColumn[] {
  if (lines.length === 0) return []

  // Group lines by page
  const pageMap = new Map<number, ReconstructedLine[]>()
  for (const line of lines) {
    const list = pageMap.get(line.page) || []
    list.push(line)
    pageMap.set(line.page, list)
  }

  const columns: LayoutColumn[] = []

  for (const [page, pageLines] of pageMap.entries()) {
    if (pageLines.length === 0) continue

    // Detect page width / bounding box
    let pageMinX = Infinity
    let pageMaxX = -Infinity
    for (const l of pageLines) {
      pageMinX = Math.min(pageMinX, l.boundingBox.x)
      pageMaxX = Math.max(pageMaxX, l.boundingBox.x + l.boundingBox.width)
    }
    const pageWidth = Math.max(1, pageMaxX - pageMinX)

    // Check X center distribution to determine multi-column split point
    const leftCluster: ReconstructedLine[] = []
    const rightCluster: ReconstructedLine[] = []
    const fullWidthCluster: ReconstructedLine[] = []

    const midPoint = pageMinX + pageWidth * 0.45

    for (const line of pageLines) {
      const lineX = line.boundingBox.x
      const lineWidth = line.boundingBox.width

      if (lineWidth > pageWidth * 0.7) {
        fullWidthCluster.push(line)
      } else if (lineX + lineWidth <= midPoint + pageWidth * 0.08 && lineX < midPoint) {
        leftCluster.push(line)
      } else if (lineX >= midPoint - pageWidth * 0.05) {
        rightCluster.push(line)
      } else {
        leftCluster.push(line)
      }
    }

    const isTwoColumn = leftCluster.length >= 3 && rightCluster.length >= 3

    if (isTwoColumn) {
      const colLeft: LayoutColumn = {
        id: `page_${page}_col_left`,
        page,
        minX: pageMinX,
        maxX: midPoint,
        lines: [...fullWidthCluster, ...leftCluster].sort((a, b) => a.boundingBox.y - b.boundingBox.y),
      }
      const colRight: LayoutColumn = {
        id: `page_${page}_col_right`,
        page,
        minX: midPoint,
        maxX: pageMaxX,
        lines: rightCluster.sort((a, b) => a.boundingBox.y - b.boundingBox.y),
      }

      columns.push(colLeft, colRight)
    } else {
      const singleCol: LayoutColumn = {
        id: `page_${page}_col_main`,
        page,
        minX: pageMinX,
        maxX: pageMaxX,
        lines: [...pageLines].sort((a, b) => a.boundingBox.y - b.boundingBox.y),
      }
      columns.push(singleCol)
    }
  }

  // Assign columnId back to lines
  for (const col of columns) {
    for (const line of col.lines) {
      line.columnId = col.id
    }
  }

  return columns
}
