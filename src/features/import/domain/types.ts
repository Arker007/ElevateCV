/**
 * Domain types for the Loss-Resilient Local PDF Resume Parser AST.
 *
 * Pipeline Stages:
 * PDF / Buffer -> RawDocument -> LayoutDocument -> SectionDocument -> ParsedResume -> ResumeContent
 */

// ============================================================================
// STAGE 1: RAW GEOMETRY & TEXT LAYER
// ============================================================================

export interface BoundingBox {
  x: number
  top: number
  width: number
  height: number
}

export interface RawTextItem extends BoundingBox {
  id: string
  str: string
  fontName: string
  fontSize: number
  isBold: boolean
  isItalic: boolean
  pageNumber: number
}

export interface RawPage {
  pageNumber: number
  width: number
  height: number
  items: RawTextItem[]
  hasUsableText: boolean
}

export interface RawDocument {
  pages: RawPage[]
  totalCharCount: number
  isScanned: boolean
}

// ============================================================================
// STAGE 2: LAYOUT & BLOCK HIERARCHY (SPATIAL / GEOMETRIC AST)
// ============================================================================

export type RegionKind = 'header' | 'main' | 'aside' | 'footer' | 'unknown'
export type BlockKind =
  | 'heading'
  | 'paragraph'
  | 'bullet-list'
  | 'list-item'
  | 'key-value'
  | 'table-row'

export interface LayoutLine extends BoundingBox {
  id: string
  text: string
  items: RawTextItem[]
  pageNumber: number
  fontSize: number
  isBold: boolean
  isUpper: boolean
}

export interface LayoutBlock extends BoundingBox {
  id: string
  kind: BlockKind
  lines: LayoutLine[]
  text: string
  pageNumber: number
  regionKind: RegionKind
  sourceItemIds: string[]
}

export interface LayoutRegion extends BoundingBox {
  id: string
  kind: RegionKind
  pageNumber: number
  blocks: LayoutBlock[]
}

export interface LayoutDocument {
  pages: {
    pageNumber: number
    regions: LayoutRegion[]
  }[]
  allBlocks: LayoutBlock[]
  bodyFontSize: number
  lineGap: number
}

// ============================================================================
// STAGE 3: SECTION SEGMENTATION & CLASSIFICATION
// ============================================================================

export interface SectionBlock {
  id: string
  /** Canonical section identifier e.g. 'work', 'education', 'skills', or 'custom:Grant Writing' */
  canonicalKey: string
  /** Display title extracted from heading block or inferred */
  title: string
  headingBlock?: LayoutBlock
  blocks: LayoutBlock[]
  confidence: number
  regionKind: RegionKind
}

export interface SectionDocument {
  sections: SectionBlock[]
  unclassifiedBlocks: LayoutBlock[]
}

// ============================================================================
// STAGE 4: SEMANTIC FIELD PROVENANCE & CONFIDENCE
// ============================================================================

export interface SourceReference {
  pageNumber: number
  sourceItemIds: string[]
  boundingBox: BoundingBox
}

export interface ParsedField<T> {
  value: T
  confidence: number // 0.0 to 1.0
  provenance: SourceReference
}

export interface PreservationReport {
  totalSourceChars: number
  retainedChars: number
  coverageRatio: number // e.g. 0.985 (98.5%)
  missingFragments: string[]
  orphanBlocks: LayoutBlock[]
}

// ============================================================================
// EXTRACTOR CONTRACTS
// ============================================================================

export interface ExtractorContext {
  section: SectionBlock
  layoutDoc: LayoutDocument
  bodyFontSize: number
}

export interface ExtractorResult<T> {
  data: T[]
  unassignedBlocks: LayoutBlock[]
}

export interface SectionExtractor<T> {
  key: string
  extract(ctx: ExtractorContext): ExtractorResult<T>
}
