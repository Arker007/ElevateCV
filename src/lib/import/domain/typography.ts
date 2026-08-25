import { RawTextSpan, BoundingBox } from './spans';

export type CapitalizationType = 'upper' | 'lower' | 'title' | 'sentence' | 'mixed';
export type TextAlignment = 'left' | 'center' | 'right' | 'unknown';

export interface StyleFingerprint {
  styleId: string; // e.g. "style-0"
  fontFamily?: string;
  fontSize: number;
  relativeLevel: number; // Normalized hierarchy level (1..N)
  fontWeight: number;
  isBold: boolean;
  isItalic: boolean;
  capitalization: CapitalizationType;
  alignment: TextAlignment;
  indentation: number;
  spacingBefore: number;
  spacingAfter: number;
}

export interface LineSegment {
  text: string;
  x: number;
  width: number;
  isRightAligned: boolean;
  spans: RawTextSpan[];
}

export interface ReconstructedLine {
  id: string;
  page: number;
  text: string;
  spans: RawTextSpan[];
  segments?: LineSegment[];
  boundingBox: BoundingBox;
  style: StyleFingerprint;
  columnId?: string;
}
