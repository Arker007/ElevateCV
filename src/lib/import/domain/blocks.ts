import { ReconstructedLine } from './typography';
import { BoundingBox } from './spans';

export type VisualRole =
  | 'DOCUMENT_NAME'
  | 'DOCUMENT_TITLE'
  | 'SECTION_HEADING'
  | 'SUBHEADING'
  | 'ENTITY'
  | 'ORGANIZATION'
  | 'METADATA'
  | 'BODY_TEXT'
  | 'BULLET_TEXT'
  | 'CONTACT'
  | 'DATE'
  | 'LOCATION'
  | 'URL';

export interface LayoutBlock {
  id: string;
  lines: ReconstructedLine[];
  boundingBox: BoundingBox;
  primaryRole: VisualRole;
  roleConfidence: number;
  columnId: string;
  sectionKey?: string;
}
