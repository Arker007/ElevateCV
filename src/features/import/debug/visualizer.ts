import { ReconstructedLine, StyleFingerprint } from '../domain/typography'
import { LayoutColumn } from '../layout/columnDetector'
import { DetectedSection } from '../sections/sectionDetector'

export interface DiagnosticSnapshot {
  totalLines: number
  medianBodyFont: number
  styleClusterCount: number
  columnCount: number
  detectedSections: { key: string; rawHeading: string; blockCount: number }[]
}

export function generateDiagnosticSnapshot(
  lines: ReconstructedLine[],
  medianBodyFont: number,
  styleClusters: Map<string, StyleFingerprint>,
  columns: LayoutColumn[],
  sections: DetectedSection[]
): DiagnosticSnapshot {
  return {
    totalLines: lines.length,
    medianBodyFont,
    styleClusterCount: styleClusters.size,
    columnCount: columns.length,
    detectedSections: sections.map((s) => ({
      key: s.key,
      rawHeading: s.rawHeading,
      blockCount: s.contentBlocks.length,
    })),
  }
}
