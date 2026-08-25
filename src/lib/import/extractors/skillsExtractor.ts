import type { SectionBlock } from '../domain/types'
import type { ResumeContent } from '@/core/types/document'
import { uid } from '@/shared/utils'

export function extractSkills(skillsSection: SectionBlock): NonNullable<ResumeContent['skills']> {
  const groups: NonNullable<ResumeContent['skills']> = []
  let currentGroup: NonNullable<ResumeContent['skills']>[number] = {
    id: uid(),
    name: skillsSection.title || 'Skills',
    level: '',
    keywords: [],
  }

  for (const block of skillsSection.blocks) {
    const text = block.text.trim()
    if (!text) continue

    // Key-value category detection e.g. "Languages: TypeScript, Python, Go" or "Instruments: HPLC, GC-MS"
    const kvMatch = text.match(/^([a-zA-Z0-9\s&/-]{2,35})\s*[:—–-]\s*(.+)$/)

    if (kvMatch) {
      const categoryName = kvMatch[1].trim()
      const rawKeywords = kvMatch[2].trim()

      const keywords = parseKeywordList(rawKeywords)
      if (keywords.length > 0) {
        groups.push({
          id: uid(),
          name: categoryName,
          level: '',
          keywords,
        })
      }
    } else if (block.kind === 'heading') {
      if (currentGroup.keywords.length > 0) {
        groups.push(currentGroup)
      }
      currentGroup = {
        id: uid(),
        name: text,
        level: '',
        keywords: [],
      }
    } else {
      const keywords = parseKeywordList(text)
      currentGroup.keywords.push(...keywords)
    }
  }

  if (currentGroup.keywords.length > 0 && !groups.some((g) => g.id === currentGroup.id)) {
    groups.push(currentGroup)
  }

  return groups.length > 0
    ? groups
    : [
        {
          id: uid(),
          name: skillsSection.title || 'Skills',
          level: '',
          keywords: [],
        },
      ]
}

export function parseKeywordList(raw: string): string[] {
  return raw
    .split(/[,•|;\n]/)
    .map((k) => k.replace(/^[-•*]\s*/, '').trim())
    .filter((k) => k.length >= 2 && k.length <= 60)
}
