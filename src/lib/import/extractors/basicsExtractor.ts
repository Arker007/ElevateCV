import type { SectionBlock, ExtractorContext, ExtractorResult } from '../domain/types'
import type { ResumeContent } from '@/core/types/document'

export function extractBasics(
  basicsSection: SectionBlock,
  summarySection?: SectionBlock
): ResumeContent['basics'] {
  const allText = basicsSection.blocks.map((b) => b.text).join('\n')

  // Email Extraction
  const emailMatch = allText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)
  const email = emailMatch ? emailMatch[0] : ''

  // Phone Extraction
  const phoneMatch = allText.match(/(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/)
  const phone = phoneMatch ? phoneMatch[0] : ''

  // URL / Social Profiles
  const urlMatches = allText.match(/(https?:\/\/[^\s]+|linkedin\.com\/in\/[^\s]+|github\.com\/[^\s]+)/gi) || []
  const profiles: NonNullable<ResumeContent['basics']>['profiles'] = []
  let primaryUrl = ''

  for (const rawUrl of urlMatches) {
    const fullUrl = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`
    if (rawUrl.includes('linkedin')) {
      profiles.push({ network: 'LinkedIn', url: fullUrl, username: extractUsername(fullUrl) })
    } else if (rawUrl.includes('github')) {
      profiles.push({ network: 'GitHub', url: fullUrl, username: extractUsername(fullUrl) })
    } else if (!primaryUrl) {
      primaryUrl = fullUrl
    }
  }

  // Name Extraction (Highest font size line in the header)
  let name = ''
  let maxFontSize = 0
  let bestLineText = ''

  for (const block of basicsSection.blocks) {
    for (const line of block.lines) {
      const lineText = line.text.trim()
      if (!lineText) continue
      // Skip contact details, links, or emails
      if (/@|http|linkedin|github|\d{5}/.test(lineText)) continue

      if (line.fontSize > maxFontSize) {
        maxFontSize = line.fontSize
        bestLineText = lineText
      }
    }
  }

  if (maxFontSize > 0 && bestLineText.length < 100) {
    name = bestLineText
  }

  // Fallback name extraction if the highest font size logic returned nothing
  if (!name) {
    for (const block of basicsSection.blocks) {
      const lineText = block.text.trim()
      if (!lineText) continue
      if (/@|http|linkedin|github|\d{5}/.test(lineText)) continue
      if (lineText.length < 50 && !lineText.includes(',')) {
        name = lineText
        break
      }
    }
  }

  // Summary Text
  let summary = ''
  if (summarySection) {
    summary = summarySection.blocks.map((b) => b.text).join(' ')
  }

  return {
    name,
    label: '',
    image: '',
    email,
    phone,
    url: primaryUrl,
    summary,
    location: {},
    profiles,
  }
}

function extractUsername(url: string): string {
  try {
    const parts = url.split('/').filter(Boolean)
    return parts[parts.length - 1] || ''
  } catch {
    return ''
  }
}
