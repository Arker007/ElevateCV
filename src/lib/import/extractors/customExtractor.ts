import type { SectionBlock } from '../domain/types'
import type { ResumeContent } from '@/core/types/document'
import { uid } from '@/shared/utils'
import { parseDateRange } from '../normalization/dates'

export function extractCustomSection(sectionBlock: SectionBlock): NonNullable<ResumeContent['custom']>[number] {
  const items: NonNullable<ResumeContent['custom']>[number]['items'] = []

  let currentItem: NonNullable<ResumeContent['custom']>[number]['items'][number] | null = null

  for (const block of sectionBlock.blocks) {
    const text = block.text.trim()
    if (!text) continue

    const isHeading = block.kind === 'heading' || (block.kind !== 'bullet-list' && block.kind !== 'list-item' && text.length < 60 && !text.includes('.'))
    const dateRange = parseDateRange(text)

    if (isHeading || currentItem === null) {
      if (currentItem) {
        items.push(currentItem)
      }

      let itemName = text
      let itemDate = ''

      if (dateRange) {
        itemDate = dateRange.raw
        itemName = itemName.replace(dateRange.raw, '').replace(/^[|,·•\-\s]+|[|,·•\-\s]+$/g, '').trim()
      }

      currentItem = {
        id: uid(),
        name: itemName || 'Detail',
        subtitle: '',
        date: itemDate,
        location: '',
        url: '',
        summary: block.kind !== 'heading' && !isHeading ? text : '',
        highlights: [],
      }
    } else {
      if (block.kind === 'bullet-list' || block.kind === 'list-item' || /^[-•*►▸▪]/.test(text)) {
        const bullets = text
          .split('\n')
          .map((l) => l.replace(/^[-•*►▸▪]\s*/, '').trim())
          .filter(Boolean)
        currentItem.highlights.push(...bullets)
      } else {
        if (!currentItem.summary && text.length < 150 && !dateRange) {
          currentItem.summary = text
        } else if (dateRange && !currentItem.date) {
          currentItem.date = dateRange.raw
        } else {
          currentItem.highlights.push(text)
        }
      }
    }
  }

  if (currentItem) {
    items.push(currentItem)
  }

  return {
    id: uid(),
    name: sectionBlock.title || 'Custom Section',
    items,
  }
}
