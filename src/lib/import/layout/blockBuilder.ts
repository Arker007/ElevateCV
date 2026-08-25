import { ReconstructedLine } from '../domain/typography'
import { LayoutBlock } from '../domain/blocks'
import { LayoutColumn } from './columnDetector'

export function buildBlocksFromColumns(columns: LayoutColumn[]): LayoutBlock[] {
  const blocks: LayoutBlock[] = []
  let blockCounter = 0

  for (const col of columns) {
    if (col.lines.length === 0) continue

    let currentBlockLines: ReconstructedLine[] = []

    const flushBlock = () => {
      if (currentBlockLines.length === 0) return

      let minX = Infinity
      let minY = Infinity
      let maxX = -Infinity
      let maxY = -Infinity

      for (const l of currentBlockLines) {
        minX = Math.min(minX, l.boundingBox.x)
        minY = Math.min(minY, l.boundingBox.y)
        maxX = Math.max(maxX, l.boundingBox.x + l.boundingBox.width)
        maxY = Math.max(maxY, l.boundingBox.y + l.boundingBox.height)
      }

      const firstLine = currentBlockLines[0]
      let role = 'BODY_TEXT' as const
      if (firstLine.style.relativeLevel >= 5) role = 'DOCUMENT_NAME' as const
      else if (firstLine.style.relativeLevel === 4) role = 'SECTION_HEADING' as const
      else if (firstLine.style.relativeLevel === 3) role = 'SUBHEADING' as const

      blocks.push({
        id: `block_${blockCounter++}`,
        lines: [...currentBlockLines],
        boundingBox: {
          x: minX,
          y: minY,
          width: Math.max(0, maxX - minX),
          height: Math.max(0, maxY - minY),
        },
        primaryRole: role,
        roleConfidence: 0.85,
        columnId: col.id,
      })

      currentBlockLines = []
    }

    for (let i = 0; i < col.lines.length; i++) {
      const line = col.lines[i]
      const isHeaderLine = line.style.relativeLevel >= 4

      if (currentBlockLines.length > 0) {
        const prevLine = currentBlockLines[currentBlockLines.length - 1]
        const prevWasHeader = prevLine.style.relativeLevel >= 4
        const verticalGap = line.boundingBox.y - (prevLine.boundingBox.y + prevLine.boundingBox.height)

        // Break block if:
        // 1. Current line is a header line
        // 2. Previous line was a header line (so headers remain isolated from body text)
        // 3. Significant vertical gap (> 1.4 * fontSize)
        if (isHeaderLine || prevWasHeader || verticalGap > line.style.fontSize * 1.4) {
          flushBlock()
        }
      }

      currentBlockLines.push(line)
    }

    flushBlock()
  }

  return blocks
}
