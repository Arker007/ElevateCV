import { StandardFonts, type PDFDocument, type PDFFont } from 'pdf-lib'
import * as fontkitNs from '@pdf-lib/fontkit'
import type { Font as FontkitFont } from '@pdf-lib/fontkit'

// @pdf-lib/fontkit is CJS: under Vite the real module ends up on `.default`,
// while under other bundlers/interop settings the namespace import IS the
// module. render.tsx hits the identical ambiguity when registering fontkit on
// the PDFDocument (see its comment); duplicated here rather than imported
// from there because render.tsx isn't in this task's touchable-files list,
// and this is the only other module that needs a real fontkit Font instance
// (to read glyph outlines for decorative text — see embedGlyphOutlines below).
const fontkit = ((fontkitNs as unknown as { default?: unknown }).default ?? fontkitNs) as {
  create(data: Uint8Array): FontkitFont
}

function resolveStandardFont(family: string, weight: number): StandardFonts {
  const fam = slug(family)
  const isBold = weight >= 600
  if (fam.includes('mono') || fam.includes('code') || fam.includes('consolas') || fam.includes('menlo') || fam.includes('courier')) {
    return isBold ? StandardFonts.CourierBold : StandardFonts.Courier
  }
  if (
    fam.includes('serif') ||
    fam.includes('garamond') ||
    fam.includes('times') ||
    fam.includes('merriweather') ||
    fam.includes('lora') ||
    fam.includes('baskerville') ||
    fam.includes('playfair') ||
    fam.includes('cinzel') ||
    fam.includes('georgia') ||
    fam.includes('cambria') ||
    fam.includes('bodoni') ||
    fam.includes('cormorant') ||
    fam.includes('spectral') ||
    fam.includes('eb-garamond') ||
    fam.includes('source-serif') ||
    fam.includes('pt-serif') ||
    fam.includes('frank-ruhl') ||
    fam.includes('libre-baskerville') ||
    fam.includes('noto-serif')
  ) {
    return isBold ? StandardFonts.TimesRomanBold : StandardFonts.TimesRoman
  }
  return isBold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica
}

export class PdfFontMissingError extends Error {}

let indexPromise: Promise<Record<string, string>> | null = null
export function loadPdfFontIndex(): Promise<Record<string, string>> {
  if (!indexPromise) {
    indexPromise = fetch('/fonts-pdf/index.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('font index missing'))))
      .catch((e) => {
        indexPromise = null
        throw e
      })
  }
  return indexPromise
}

const slug = (family: string) =>
  family
    .replace(/^['"]|['"]$/g, '')
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Pure font-key resolution, exported for testing. */
export function resolveFontKey(index: Record<string, string>, family: string, weight: number): string | null {
  const fam = slug(family)
  if (index[`${fam}|${weight}`]) return `${fam}|${weight}`
  const weights = Object.keys(index)
    .filter((k) => k.startsWith(`${fam}|`))
    .map((k) => Number(k.split('|')[1]))
    .sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight))
  return weights.length ? `${fam}|${weights[0]}` : null
}

/** Embeds each (family, weight) once per document. */
export class PdfFontCache {
  private cache = new Map<string, Promise<PDFFont>>()
  private glyphFontCache = new Map<string, Promise<FontkitFont>>()
  private bytesCache = new Map<string, Promise<Uint8Array>>()
  constructor(
    private doc: PDFDocument,
    private index: Record<string, string>
  ) {}

  embed(family: string, weight: number): Promise<PDFFont> {
    const key = this.resolve(family, weight)
    if (!key) {
      return this.doc.embedFont(resolveStandardFont(family, weight))
    }
    let p = this.cache.get(key)
    if (!p) {
      p = this.bytesFor(key)
        .then((b) => this.doc.embedFont(b, { subset: true }))
        .catch((err) => {
          console.warn(`[pdf] failed to embed custom font ${family} (${weight}), falling back to standard font:`, err)
          return this.doc.embedFont(resolveStandardFont(family, weight))
        })
      this.cache.set(key, p)
    }
    return p
  }

  /**
   * For DECORATIVE glyphs only (see paint.ts's vector-outline drawing path,
   * used for SVG logo marks and CSS separator/bullet glyphs) — the raw
   * fontkit `Font` backing this (family, weight), so callers can pull real
   * glyph outlines via `font.layout(text).glyphs[i].path` instead of drawing
   * extractable PDF text. Shares font bytes with `embed()` through
   * `bytesFor`, so this never doubles a network fetch for a (family, weight)
   * already used for real text on the same page.
   */
  embedGlyphOutlines(family: string, weight: number): Promise<FontkitFont> {
    const key = this.resolve(family, weight)
    if (!key) {
      return Promise.resolve({
        unitsPerEm: 1000,
        layout: (text: string) => ({
          glyphs: Array.from(text).map(() => ({
            path: {
              toSVG: () => '',
              toFunction: () => () => {},
              commands: [],
            },
          })),
          positions: Array.from(text).map(() => ({ xAdvance: 500, xOffset: 0, yOffset: 0 })),
        }),
      } as unknown as FontkitFont)
    }
    let p = this.glyphFontCache.get(key)
    if (!p) {
      p = this.bytesFor(key).then((b) => {
        try {
          const font = fontkit.create(b)
          // Verify tables / unitsPerEm are accessible
          if (!font || !font.unitsPerEm) {
            throw new Error('Font missing unitsPerEm')
          }
          return font
        } catch (e) {
          console.warn(`[pdf] failed to parse glyph outlines for ${family} (${weight}):`, e)
          // Fallback mock fontkit font with dummy glyphs/paths to prevent unhandled rejection
          return {
            unitsPerEm: 1000,
            layout: (text: string) => ({
              glyphs: Array.from(text).map(() => ({
                path: {
                  toSVG: () => '',
                  toFunction: () => () => {},
                  commands: [],
                },
              })),
              positions: Array.from(text).map(() => ({ xAdvance: 500, xOffset: 0, yOffset: 0 })),
            }),
          } as unknown as FontkitFont
        }
      })
      this.glyphFontCache.set(key, p)
    }
    return p
  }

  private bytesFor(key: string): Promise<Uint8Array> {
    let p = this.bytesCache.get(key)
    if (!p) {
      p = fetch(`/fonts-pdf/${this.index[key]}`)
        .then((r) => r.arrayBuffer())
        .then((b) => new Uint8Array(b))
      this.bytesCache.set(key, p)
    }
    return p
  }

  /** exact weight, else nearest weight in the same family */
  private resolve(family: string, weight: number): string | null {
    return resolveFontKey(this.index, family, weight)
  }
}
