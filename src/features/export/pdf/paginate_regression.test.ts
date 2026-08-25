import { describe, it, expect } from 'vitest'
import { paginate, combineColumns, PaginationImpossibleError } from './paginate'
import type { PageBlock } from './paginate'

describe('R2 — PAGINATION REGRESSION COVERAGE', () => {
  // Helpers to construct realistic test blocks
  const createLineBlock = (top: number, height: number, keepWithNext = false): PageBlock => ({
    kind: 'line',
    topPx: top,
    bottomPx: top + height,
    ...(keepWithNext ? { keepWithNext } : {})
  })

  const createAtomicBlock = (top: number, height: number): PageBlock => ({
    kind: 'atomic',
    topPx: top,
    bottomPx: top + height
  })

  const createSectionGap = (top: number, height: number): PageBlock => ({
    kind: 'section-gap',
    topPx: top,
    bottomPx: top + height
  })

  const createEntryGap = (top: number, height: number): PageBlock => ({
    kind: 'entry-gap',
    topPx: top,
    bottomPx: top + height
  })

  /* --------------------------------------------------------- 1. Single Page */
  describe('Single Page Scenarios', () => {
    it('returns no cuts when the entire content fits within the single page height limit', () => {
      const blocks: PageBlock[] = [
        createLineBlock(0, 15),
        createEntryGap(15, 10),
        createLineBlock(25, 20)
      ]
      const result = paginate({
        blocks,
        contentHeightPx: 45,
        usablePageHeightPx: 100
      })
      expect(result.cutsPx).toEqual([])
      expect(result.pageCount).toBe(1)
    })

    it('returns no cuts when the total height matches the exact limit', () => {
      const blocks: PageBlock[] = [
        createLineBlock(0, 50),
        createLineBlock(50, 50)
      ]
      const result = paginate({
        blocks,
        contentHeightPx: 100,
        usablePageHeightPx: 100
      })
      expect(result.cutsPx).toEqual([])
      expect(result.pageCount).toBe(1)
    })
  })

  /* --------------------------------------------------------- 2. Multi-Page */
  describe('Multi-Page Scenarios', () => {
    it('paginates a long continuous document across 3 pages using correct search windows and cut offsets', () => {
      const blocks: PageBlock[] = [
        createLineBlock(0, 45),
        createSectionGap(45, 10),   // mid = 50 -> cut 1
        createLineBlock(55, 95),    // total height so far 150
        createSectionGap(150, 10),  // mid = 155 -> cut 2
        createLineBlock(160, 80)    // tail
      ]
      // Sized to hit first-page window (budget 55 -> low 45.1 -> 50 fits!)
      // and second-page window (budget 110 -> low 140.2 -> 155 fits!)
      const result = paginate({
        blocks,
        contentHeightPx: 240,
        firstPageUsablePageHeightPx: 55,
        usablePageHeightPx: 110
      })
      expect(result.cutsPx).toEqual([50, 155])
      expect(result.pageCount).toBe(3)
    })

    it('handles deep multi-page (4+ pages) correctly updating offsets with each successive page break', () => {
      const blocks: PageBlock[] = [
        createLineBlock(0, 40),
        createSectionGap(40, 10),   // y = 45 -> cut 1
        createLineBlock(50, 40),
        createSectionGap(90, 10),   // y = 95 -> cut 2
        createLineBlock(100, 40),
        createSectionGap(140, 10),  // y = 145 -> cut 3
        createLineBlock(150, 40)
      ]
      const result = paginate({
        blocks,
        contentHeightPx: 190,
        usablePageHeightPx: 55,
        searchWindowRatio: 0.2 // widening window low limit to 44, so 45, 95, 145 are all within window limits
      })
      expect(result.cutsPx).toEqual([45, 95, 145])
      expect(result.pageCount).toBe(4)
    })
  })

  /* --------------------------------------------------------- 3. Long Sections */
  describe('Long Sections & Large Elements', () => {
    it('correctly falls back to internal line gaps within oversized section blocks that span over a full page', () => {
      // 120px tall block, but page limit is 100px.
      // Section has internal line gaps at y = 45 and y = 85.
      // It should successfully break at y = 85.
      const blocks: PageBlock[] = [
        createLineBlock(0, 40),
        createLineBlock(45, 40), // gap [40, 45], mid = 42.5
        createLineBlock(85, 35)  // gap [85, 85], mid = 85 (ideal is 100, window low is 82. 85 falls beautifully inside)
      ]
      const result = paginate({
        blocks,
        contentHeightPx: 120,
        usablePageHeightPx: 100
      })
      expect(result.cutsPx).toEqual([85])
      expect(result.pageCount).toBe(2)
    })

    it('throws PaginationImpossibleError when encountering a single atomic element taller than the page budget with no cuttable gaps', () => {
      const blocks: PageBlock[] = [
        createAtomicBlock(0, 120)
      ]
      expect(() => paginate({
        blocks,
        contentHeightPx: 120,
        usablePageHeightPx: 100
      })).toThrow(PaginationImpossibleError)
    })
  })

  /* --------------------------------------------------------- 4. Page Breaks / Pins */
  describe('Page Breaks (User Pins / Forced Cuts)', () => {
    it('honors user-defined legal forced cuts by treating them as absolute page boundaries', () => {
      const blocks: PageBlock[] = [
        createLineBlock(0, 40),
        createSectionGap(40, 10), // gap mid = 45. User forces cut here.
        createLineBlock(50, 100)
      ]
      const result = paginate({
        blocks,
        contentHeightPx: 150,
        usablePageHeightPx: 200,
        forcedCutsPx: [45]
      })
      expect(result.cutsPx).toEqual([45])
      expect(result.pageCount).toBe(2)
    })

    it('silently ignores forced cuts that fall directly inside active ink (text lines/images)', () => {
      const blocks: PageBlock[] = [
        createLineBlock(0, 100) // ink everywhere [0, 100]
      ]
      const result = paginate({
        blocks,
        contentHeightPx: 100,
        usablePageHeightPx: 150,
        forcedCutsPx: [50] // overlaps active ink -> illegal, should be dropped
      })
      expect(result.cutsPx).toEqual([])
      expect(result.pageCount).toBe(1)
    })

    it('ignores forced cuts that land outside the bounds of the actual continuous document layout', () => {
      const blocks: PageBlock[] = [
        createLineBlock(0, 100)
      ]
      const result = paginate({
        blocks,
        contentHeightPx: 100,
        usablePageHeightPx: 150,
        forcedCutsPx: [-10, 0, 100, 150] // all out of bounds -> should be dropped
      })
      expect(result.cutsPx).toEqual([])
      expect(result.pageCount).toBe(1)
    })
  })

  /* --------------------------------------------------------- 5. Orphan & Widow Prevention */
  describe('Orphan & Widow Prevention', () => {
    it('prevents orphan headings by rejecting cuts immediately following a keepWithNext block, snapping above it', () => {
      const blocks: PageBlock[] = [
        createLineBlock(0, 50),
        createSectionGap(50, 10), // y = 55
        createLineBlock(60, 30, true), // Heading! y is [60, 90], keepWithNext = true
        createLineBlock(90, 80) // content body [90, 170]
      ]
      // Ideal cut on page 1 is 65.
      // The gap immediately after the heading is at y = 90. Without keepWithNext, 90 would be considered.
      // But 90 is illegal because it sits after heading (keepWithNext).
      // So the engine must fall back and snap cut up to y = 55 (before the heading).
      // Page 2 budget is set large enough to accommodate the rest of the document.
      const result = paginate({
        blocks,
        contentHeightPx: 170,
        firstPageUsablePageHeightPx: 65,
        usablePageHeightPx: 120
      })
      expect(result.cutsPx).toEqual([55])
      expect(result.pageCount).toBe(2)
    })

    it('accepts a cut immediately preceding a keepWithNext block since it is completely safe', () => {
      const blocks: PageBlock[] = [
        createLineBlock(0, 40),
        createSectionGap(40, 10), // y = 45 -> legal cut right before heading
        createLineBlock(50, 30, true), // Heading
        createLineBlock(80, 80) // content
      ]
      // First page budget is 52. Gap is at 45 (within first page window).
      // Second page budget is set large to hold the rest of the content safely.
      const result = paginate({
        blocks,
        contentHeightPx: 160,
        firstPageUsablePageHeightPx: 52,
        usablePageHeightPx: 120
      })
      expect(result.cutsPx).toEqual([45])
      expect(result.pageCount).toBe(2)
    })
  })

  /* --------------------------------------------------------- 6. Varying Typography */
  describe('Varying Typography Scenarios', () => {
    it('handles compact typography configurations correctly (smaller line heights and tight spacings)', () => {
      // Sizing under line-height: 1.15 (11.5px lines, tight 4px gaps)
      const blocks: PageBlock[] = [
        createLineBlock(0, 11.5),
        createLineBlock(15.5, 11.5), // gap mid = 13.5
        createLineBlock(31, 11.5),   // gap mid = 29
        createLineBlock(46.5, 11.5)  // gap mid = 44.75
      ]
      const result = paginate({
        blocks,
        contentHeightPx: 58,
        usablePageHeightPx: 35
      })
      // Ideal is 35. Window: [35 - 6.3, 35] = [28.7, 35].
      // Candidate at 29 fits perfectly inside the search window!
      expect(result.cutsPx).toEqual([29])
      expect(result.pageCount).toBe(2)
    })

    it('handles loose/large typography configurations cleanly (larger font size and spacious line-heights)', () => {
      // Larger headings with line-height: 1.6 and 18px text (28.8px height, 16px gaps)
      const blocks: PageBlock[] = [
        createLineBlock(0, 28.8),
        createSectionGap(28.8, 16), // gap mid = 36.8
        createLineBlock(44.8, 28.8),
        createSectionGap(73.6, 16), // gap mid = 81.6
        createLineBlock(89.6, 28.8)
      ]
      const result = paginate({
        blocks,
        contentHeightPx: 118.4,
        usablePageHeightPx: 70
      })
      // Ideal is 70. Window is [57.4, 70].
      // There are no section gaps in the window. It fallback-scans past the ideal boundary (70) and selects 81.6.
      expect(result.cutsPx).toEqual([81.6])
      expect(result.pageCount).toBe(2)
    })
  })

  /* --------------------------------------------------------- 7. Varying Margins */
  describe('Varying Page Margins & Padding Budgets', () => {
    it('supports narrow margins (larger page budget)', () => {
      const blocks: PageBlock[] = [
        createLineBlock(0, 60),
        createSectionGap(60, 10), // mid = 65
        createLineBlock(70, 40)
      ]
      // narrow margin: e.g. 6mm margin translates to a high budget (e.g., usable height 90px)
      const result = paginate({
        blocks,
        contentHeightPx: 110,
        usablePageHeightPx: 90,
        searchWindowRatio: 0.3
      })
      expect(result.cutsPx).toEqual([65])
      expect(result.pageCount).toBe(2)
    })

    it('supports wide margins (smaller page budget)', () => {
      const blocks: PageBlock[] = [
        createLineBlock(0, 40),
        createSectionGap(40, 10), // mid = 45
        createLineBlock(50, 40)
      ]
      // wide margin: e.g., 25mm margin -> small usable page budget (e.g. 50px)
      const result = paginate({
        blocks,
        contentHeightPx: 90,
        usablePageHeightPx: 50
      })
      expect(result.cutsPx).toEqual([45])
      expect(result.pageCount).toBe(2)
    })
  })

  /* --------------------------------------------------------- 8. Multiple Templates (Columns) */
  describe('Multiple Templates (Single vs Two-Column Layout)', () => {
    it('combines mismatched column heights (tall main, short sidebar) safely and paginates the combined stream', () => {
      const main: PageBlock[] = [
        createLineBlock(0, 50),
        createSectionGap(50, 20), // gap [50, 70]
        createLineBlock(70, 80)
      ]
      const aside: PageBlock[] = [
        createLineBlock(0, 40) // aside ends early, main governs past y = 40
      ]

      const combined = combineColumns([main, aside])
      expect(combined).toEqual([
        createLineBlock(0, 50),
        createSectionGap(50, 20),
        createLineBlock(70, 80)
      ])

      const result = paginate({
        blocks: combined,
        contentHeightPx: 150,
        firstPageUsablePageHeightPx: 70, // sets first budget to 70 -> low 57.4 -> 60 fits!
        usablePageHeightPx: 100
      })
      expect(result.cutsPx).toEqual([60]) // midpoint of [50, 70]
      expect(result.pageCount).toBe(2)
    })

    it('performs conservative tier downgrades when columns disagree on gap type', () => {
      const main: PageBlock[] = [
        createLineBlock(0, 50),
        createSectionGap(50, 100), // Section gap across [50, 150]
        createLineBlock(150, 50)
      ]
      const aside: PageBlock[] = [
        createLineBlock(0, 60),
        createLineBlock(65, 85) // unmarked line gap [60, 65] -> tier disagreement!
      ]

      const combined = combineColumns([main, aside])
      // Mutual clearing only at [60, 65].
      // main has section-gap (rank 0), aside has line gap (rank 2).
      // Disagreement -> Downgraded one notch below strongest: section-gap -> entry-gap!
      const gap = combined.find(b => b.topPx === 60 && b.bottomPx === 65)
      expect(gap?.kind).toBe('entry-gap')
    })
  })
})
