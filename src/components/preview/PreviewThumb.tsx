import { memo, useLayoutEffect, useRef, useState } from 'react'
import type { ResumeDocument } from '@/core/types/document'
import { PAGE_DIMENSIONS } from '@/core/types/metadata'
import { TemplateRenderer } from '@/templates/TemplateRenderer'

/** A scaled, non-interactive single-page thumbnail of a resume.
 *  It sizes itself to its parent's CONTENT box (ResizeObserver), so responsive
 *  grid cells never crop the page — `width` is only the pre-measure fallback. */
export const PreviewThumb = memo(function PreviewThumb({
  doc,
  width = 150,
  disableResize = false,
}: {
  doc: ResumeDocument
  width?: number
  disableResize?: boolean
}) {
  const { w: pageW, h: pageH } = PAGE_DIMENSIONS[doc.metadata.page.format]
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(width)

  useLayoutEffect(() => {
    if (disableResize) {
      if (w !== width) setW(width)
      return
    }
    const parent = ref.current?.parentElement
    if (!parent || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      const cw = entries[0]?.contentRect.width
      if (cw) {
        setW((prev) => (Math.abs(cw - prev) > 2 ? cw : prev))
      }
    })
    ro.observe(parent)
    return () => ro.disconnect()
  }, [disableResize, width])

  const activeW = disableResize ? width : w
  const scale = activeW / pageW
  return (
    <div
      ref={ref}
      className="overflow-hidden bg-white select-none shrink-0"
      style={{
        width: activeW,
        height: pageH * scale,
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale',
        textRendering: 'geometricPrecision',
      }}
      aria-hidden
    >
      <div
        style={{
          width: pageW,
          height: pageH,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          pointerEvents: 'none',
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
          textRendering: 'geometricPrecision',
        }}
      >
        <div
          style={{
            width: pageW,
            minHeight: pageH,
            WebkitFontSmoothing: 'antialiased',
            MozOsxFontSmoothing: 'grayscale',
            textRendering: 'geometricPrecision',
          }}
        >
          <TemplateRenderer doc={doc} mode="thumbnail" />
        </div>
      </div>
    </div>
  )
})
