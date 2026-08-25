import type { SectionBlock } from '../domain/types'
import type { ResumeContent } from '@/core/types/document'
import { uid } from '@/shared/utils'

const DATE_RANGE_RE = /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*[\s–—\-to]+\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}|Present|Current|Now)/i

export function extractWork(workSection: SectionBlock): NonNullable<ResumeContent['work']> {
  const entries: NonNullable<ResumeContent['work']> = []

  let currentWork: NonNullable<ResumeContent['work']>[number] | null = null

  for (const block of workSection.blocks) {
    const text = block.text.trim()
    if (!text) continue

    const dateMatch = text.match(DATE_RANGE_RE)

    if (dateMatch || block.kind === 'heading' || (currentWork === null && block.lines[0]?.isBold)) {
      // Save previous entry
      if (currentWork) {
        entries.push(currentWork)
      }

      let position = text
      let company = ''
      let startDate = ''
      let endDate = ''

      if (dateMatch) {
        startDate = dateMatch[1] || ''
        endDate = dateMatch[2] || ''
        position = text.replace(DATE_RANGE_RE, '').trim()
      }

      // Split position and company if separated by '|', 'at', '—', or ','
      if (/[|—–-]/.test(position)) {
        const parts = position.split(/[|—–-]/).map((s) => s.trim())
        position = parts[0] || ''
        company = parts[1] || ''
      } else if (/\bat\b/i.test(position)) {
        const parts = position.split(/\bat\b/i).map((s) => s.trim())
        position = parts[0] || ''
        company = parts[1] || ''
      }

      currentWork = {
        id: uid(),
        name: company || 'Company',
        position: position || 'Role',
        url: '',
        startDate,
        endDate,
        summary: '',
        location: '',
        highlights: [],
      }
    } else if (currentWork) {
      if (block.kind === 'bullet-list' || block.kind === 'list-item' || /^[-•*]/.test(text)) {
        const bullets = text.split('\n').map((l) => l.replace(/^[-•*]\s*/, '').trim()).filter(Boolean)
        currentWork.highlights.push(...bullets)
      } else {
        if (!currentWork.summary) {
          currentWork.summary = text
        } else {
          currentWork.highlights.push(text)
        }
      }
    }
  }

  if (currentWork) {
    entries.push(currentWork)
  }

  return entries
}
