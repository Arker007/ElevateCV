import { ReconstructedLine, StyleFingerprint } from '../domain/typography'

export function analyzeTypography(lines: ReconstructedLine[]): {
  lines: ReconstructedLine[]
  medianBodyFont: number
  styleClusters: Map<string, StyleFingerprint>
} {
  if (lines.length === 0) {
    return { lines: [], medianBodyFont: 10, styleClusters: new Map() }
  }

  // 1. Calculate cumulative text length per font size to find median body font
  const fontSizeWeights = new Map<number, number>()
  for (const line of lines) {
    const size = Math.round(line.style.fontSize * 2) / 2 // round to 0.5 step
    const curr = fontSizeWeights.get(size) || 0
    fontSizeWeights.set(size, curr + line.text.length)
  }

  let medianBodyFont = 10
  let maxWeight = -1
  for (const [size, weight] of fontSizeWeights.entries()) {
    if (weight > maxWeight) {
      maxWeight = weight
      medianBodyFont = size
    }
  }

  // 2. Rank unique font sizes in descending order
  const rawSizes = Array.from(new Set(lines.map((l) => Math.round(l.style.fontSize * 2) / 2))).sort((a, b) => b - a)
  
  // Cluster distinct font tiers (group sizes within 0.6pt)
  const fontTiers: number[] = []
  for (const s of rawSizes) {
    if (!fontTiers.some((t) => Math.abs(t - s) < 0.6)) {
      fontTiers.push(s)
    }
  }
  fontTiers.sort((a, b) => b - a)

  // Identify tiers above median body font
  const headingTiers = fontTiers.filter((s) => s > medianBodyFont * 1.12)

  // 3. Assign relative typography levels based on rank in font size
  // Rank 1 (Largest) -> Document Header / Banner (Level 6)
  // Rank 2 (2nd largest) -> Candidate Name / Document Title (Level 5)
  // Rank 3 (3rd largest) -> Section Heading Target (Level 4)
  const styleClusters = new Map<string, StyleFingerprint>()
  let clusterCounter = 0

  const processedLines = lines.map((line, idx) => {
    const fSize = line.style.fontSize
    let relativeLevel = 2 // Default body

    if (fSize < medianBodyFont * 0.88) {
      relativeLevel = 1 // Small / footnote / metadata
    } else if (headingTiers.length >= 3) {
      if (Math.abs(fSize - headingTiers[0]) < 0.6) {
        relativeLevel = 6 // Rank 1: Document Header / Banner (e.g. CURRICULUM VITAE)
      } else if (Math.abs(fSize - headingTiers[1]) < 0.6) {
        relativeLevel = 5 // Rank 2: Candidate Full Name / Title
      } else if (Math.abs(fSize - headingTiers[2]) < 0.6) {
        relativeLevel = 4 // Rank 3: Section Heading
      } else if (fSize > medianBodyFont * 1.05 || line.style.isBold) {
        relativeLevel = 3 // Subheadings / Roles / Degrees
      } else {
        relativeLevel = 2 // Body
      }
    } else if (headingTiers.length === 2) {
      if (Math.abs(fSize - headingTiers[0]) < 0.6) {
        relativeLevel = 5 // Rank 1: Candidate Name / Document Title
      } else if (Math.abs(fSize - headingTiers[1]) < 0.6) {
        relativeLevel = 4 // Rank 2: Section Heading
      } else if (fSize > medianBodyFont * 1.05 || line.style.isBold) {
        relativeLevel = 3 // Subheading
      } else {
        relativeLevel = 2
      }
    } else if (headingTiers.length === 1) {
      if (Math.abs(fSize - headingTiers[0]) < 0.6) {
        relativeLevel = 4 // Section Heading / Name Level
      } else if (fSize > medianBodyFont * 1.05 || line.style.isBold) {
        relativeLevel = 3
      } else {
        relativeLevel = 2
      }
    } else {
      if (fSize <= medianBodyFont * 1.08 && !line.style.isBold) {
        relativeLevel = 2
      } else if (fSize <= medianBodyFont * 1.35) {
        relativeLevel = 3
      } else if (fSize <= medianBodyFont * 1.65) {
        relativeLevel = 4
      } else {
        relativeLevel = 5
      }
    }

    // Calculate vertical spacing before & after
    const prevLine = idx > 0 && lines[idx - 1].page === line.page ? lines[idx - 1] : null
    const nextLine = idx < lines.length - 1 && lines[idx + 1].page === line.page ? lines[idx + 1] : null

    const spacingBefore = prevLine
      ? Math.max(0, line.boundingBox.y - (prevLine.boundingBox.y + prevLine.boundingBox.height))
      : 0
    const spacingAfter = nextLine
      ? Math.max(0, nextLine.boundingBox.y - (line.boundingBox.y + line.boundingBox.height))
      : 0

    // Create fingerprint cluster key
    const fpKey = `${relativeLevel}_${line.style.isBold ? 'B' : 'R'}_${line.style.isItalic ? 'I' : 'N'}_${line.style.capitalization}`

    let fingerprint = styleClusters.get(fpKey)
    if (!fingerprint) {
      fingerprint = {
        styleId: `style-${clusterCounter++}`,
        fontSize: fSize,
        fontWeight: line.style.fontWeight,
        isBold: line.style.isBold,
        isItalic: line.style.isItalic,
        relativeLevel,
        capitalization: line.style.capitalization,
        alignment: line.style.alignment,
        indentation: line.boundingBox.x,
        spacingBefore,
        spacingAfter,
      }
      styleClusters.set(fpKey, fingerprint)
    }

    return {
      ...line,
      style: {
        ...fingerprint,
        spacingBefore,
        spacingAfter,
      },
    }
  })

  return {
    lines: processedLines,
    medianBodyFont,
    styleClusters,
  }
}
