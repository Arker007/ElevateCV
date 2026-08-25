export interface RawTextSpan {
  id: string;
  text: string;
  page: number;
  x: number;
  y: number; // Y coordinate (PDF baseline or top)
  width: number;
  height: number;
  fontName?: string;
  fontFamily?: string;
  fontSize: number;
  fontWeight: number; // 400 = regular, 700 = bold
  isBold: boolean;
  isItalic: boolean;
  transform: number[];
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}
