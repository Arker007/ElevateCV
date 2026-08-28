export type LayoutModeType = 'ONE_COLUMN' | 'TWO_COLUMN' | 'MIX'
export type HeaderPositionType = 'TOP' | 'LEFT' | 'RIGHT'
export type TargetColumnType = 'LEFT' | 'RIGHT' | 'FULL'

export interface LayoutBlock {
  id: string
  type: 'SECTION' | 'PAGE_BREAK' | 'HEADER'
  title: string
  layoutSpan: 1 | 2
  targetColumn: TargetColumnType
  sectionKey?: string
}

export function normalizeMode(raw: unknown): LayoutModeType {
  if (raw === 'mix' || raw === 'MIX') return 'MIX'
  if (raw === 2 || raw === 'TWO_COLUMN' || raw === 'two') return 'TWO_COLUMN'
  return 'ONE_COLUMN'
}

export function normalizeHeaderPos(raw: unknown): HeaderPositionType {
  if (raw === 'LEFT' || raw === 'left') return 'LEFT'
  if (raw === 'RIGHT' || raw === 'right') return 'RIGHT'
  return 'TOP'
}
