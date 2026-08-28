import type { RawDocument, RawPage, RawTextItem } from '../domain/types'
import { ocrPage } from '../ocr'

/**
 * Reads a PDF file (ArrayBuffer) using pdfjs-dist and constructs a lossless RawDocument AST.
 */
export async function readRawDocument(pdfBuffer: ArrayBuffer): Promise<RawDocument> {
  const pdfjsLib = await import('pdfjs-dist')
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
    const pdfWorkerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
  }

  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(pdfBuffer) })
  const doc = await loadingTask.promise

  const pages: RawPage[] = []
  let totalCharCount = 0
  let isAnyPageScanned = false

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const viewport = page.getViewport({ scale: 1.0 })
    const textContent = await page.getTextContent()

    let items: RawTextItem[] = []
    let itemIdx = 0

    for (const item of textContent.items) {
      if (!('str' in item) || !item.str || !item.str.trim()) continue

      const tx = item.transform // [scaleX, skewY, skewX, scaleY, translateX, translateY]
      const fontSize = Math.abs(tx[0]) || Math.abs(tx[3]) || 10
      const x = tx[4]
      const top = viewport.height - tx[5] - fontSize
      const width = item.width || item.str.length * fontSize * 0.55
      const height = item.height || fontSize

      const fontName = item.fontName || ''
      const fontLower = fontName.toLowerCase()
      const isBold = fontLower.includes('bold') || fontLower.includes('heavy') || fontLower.includes('black')
      const isItalic = fontLower.includes('italic') || fontLower.includes('oblique')

      const rawItem: RawTextItem = {
        id: `p${p}_i${itemIdx++}`,
        str: item.str,
        fontName,
        fontSize: Math.round(fontSize * 10) / 10,
        isBold,
        isItalic,
        x: Math.round(x * 10) / 10,
        top: Math.round(top * 10) / 10,
        width: Math.round(width * 10) / 10,
        height: Math.round(height * 10) / 10,
        pageNumber: p,
      }

      items.push(rawItem)
    }

    // Measure total character length in page
    const pageCharCount = items.reduce((acc, it) => acc + it.str.length, 0)
    let hasUsableText = pageCharCount > 30

    // Trigger OCR fallback if text layer is missing/unusable
    if (!hasUsableText) {
      isAnyPageScanned = true
      try {
        const returnedOcrItems = await ocrPage(page, p)
        let ocrIdx = 0
        const ocrItems: RawTextItem[] = []

        for (const item of returnedOcrItems) {
          ocrItems.push({
            id: `p${p}_ocr${ocrIdx++}`,
            str: item.str,
            fontName: 'TesseractOCR',
            fontSize: item.height || 10,
            isBold: false,
            isItalic: false,
            x: item.x,
            top: item.top,
            width: item.width,
            height: item.height,
            pageNumber: p,
          })
        }

        if (ocrItems.length > 0) {
          items = ocrItems
          hasUsableText = true
        }
      } catch (err) {
        console.warn(`[rawReader] OCR failed for page ${p}:`, err)
      }
    }

    const pageTotalChars = items.reduce((acc, it) => acc + it.str.length, 0)
    totalCharCount += pageTotalChars

    pages.push({
      pageNumber: p,
      width: viewport.width,
      height: viewport.height,
      items,
      hasUsableText,
    })
  }

  return {
    pages,
    totalCharCount,
    isScanned: isAnyPageScanned,
  }
}
