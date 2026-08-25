import { RawTextSpan } from '../domain/spans';
import { RawDocument } from '../domain/types';
import { readRawDocument } from '../pdf/rawReader';

export async function extractRawSpansFromPdf(pdfBuffer: ArrayBuffer): Promise<RawTextSpan[]> {
  const rawDoc: RawDocument = await readRawDocument(pdfBuffer);
  const spans: RawTextSpan[] = [];

  for (const page of rawDoc.pages) {
    for (const item of page.items) {
      spans.push({
        id: item.id,
        text: item.str,
        page: item.pageNumber,
        x: item.x,
        y: item.top, // top-relative y coordinate
        width: item.width,
        height: item.height,
        fontName: item.fontName,
        fontSize: item.fontSize,
        fontWeight: item.isBold ? 700 : 400,
        isBold: item.isBold,
        isItalic: item.isItalic,
        transform: [1, 0, 0, 1, item.x, item.top],
      });
    }
  }

  return spans;
}
