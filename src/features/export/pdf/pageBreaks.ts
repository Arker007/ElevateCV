/**
 * Resolves user-pinned page breaks (`metadata.page.breaks`, 2026-08-17 spec)
 * to forced cut positions in a live document tree. BOTH consumers use this
 * on their own print-geometry root — render.tsx on its off-screen export
 * sheet, ResumePreview on the print-measure portal — so the export and the
 * preview derive identical forced cuts from identical geometry (the same
 * WYSIWYG-parity argument paginate() itself rests on).
 *
 * A pin names a section (`data-section`, the anchor contract pageChromeMap
 * established) or one entry inside it (`data-item-id`, the content item's
 * own stable id — stamped by sections.tsx on every entry wrapper). The
 * forced cut lives in the GAP immediately above the target: the midpoint
 * between the previous rendered sibling's bottom and the target's top.
 * Unresolvable pins (target deleted/hidden/zero-height) contribute nothing —
 * paginate() additionally drops any forced cut that lands illegally, so a
 * stale pin can never corrupt an export.
 */
import type { PageBreakPin } from '@/core/types/metadata'

function previousRenderedSibling(el: Element): Element | null {
  let sib = el.previousElementSibling
  while (sib && (sib as HTMLElement).getBoundingClientRect().height <= 0) sib = sib.previousElementSibling
  return sib
}

export function resolveForcedCutsPx(root: HTMLElement, pins: PageBreakPin[]): number[] {
  const rootTop = root.getBoundingClientRect().top
  const out = new Set<number>()

  if (pins && pins.length) {
    for (const pin of pins) {
      const section = root.querySelector<HTMLElement>(`.rm-section[data-section="${CSS.escape(pin.section)}"]`)
      if (!section) continue
      let target: HTMLElement | null = section
      if (pin.itemId) {
        target = section.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(pin.itemId)}"]`)
        if (!target) continue
      }
      const rect = target.getBoundingClientRect()
      if (rect.height <= 0) continue
      const prev = previousRenderedSibling(target)
      const prevBottom = prev ? prev.getBoundingClientRect().bottom : rect.top
      const gapTop = Math.min(prevBottom, rect.top)
      const isSectionPin = !pin.itemId
      const y = isSectionPin ? gapTop - rootTop : (gapTop + rect.top) / 2 - rootTop
      if (y > 0) out.add(y)
    }
  }

  // Also resolve DOM page break divider elements directly
  const breakElements = root.querySelectorAll<HTMLElement>('[data-page-break="true"], .rm-page-break-divider')
  for (const el of Array.from(breakElements)) {
    const rect = el.getBoundingClientRect()
    const prev = previousRenderedSibling(el)
    const prevBottom = prev ? prev.getBoundingClientRect().bottom : rect.top
    const gapTop = Math.min(prevBottom, rect.top)
    const isSectionBreak = el.classList.contains('rm-section') || el.closest('.rm-section') === el || el.classList.contains('rm-section-break') || el.dataset.sectionBreak === 'true'
    const y = isSectionBreak ? gapTop - rootTop : (gapTop + rect.top) / 2 - rootTop
    if (y > 0) {
      out.add(y)
    } else if (rect.top - rootTop > 0) {
      out.add(rect.top - rootTop)
    }
  }

  return [...out].sort((a, b) => a - b)
}
