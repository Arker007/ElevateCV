import { DetectedSection } from '../sections/sectionDetector'
import { parseDateRange, DateRangeResult } from '../normalization/dates'

export interface ExtractedExperience {
  company: string
  position: string
  location?: string
  startDate?: string
  endDate?: string
  isCurrent?: boolean
  description: string[]
}

const COMMON_ROLE_TITLES =
  /\b(engineer|developer|designer|architect|manager|director|lead|head|consultant|analyst|associate|intern|specialist|officer|scientist|researcher|fellow|technician|assistant|instructor|professor|lecturer|trainee|administrator|coordinator)\b/i

const COMMON_COMPANY_INDICATORS =
  /\b(inc|corp|ltd|llc|pvt|gmbh|co|technologies|solutions|services|systems|labs|university|institute|centre|center|foundation|agency)\b/i

export function extractExperience(section?: DetectedSection): ExtractedExperience[] {
  if (!section || section.contentBlocks.length === 0) return []

  const items: ExtractedExperience[] = []

  for (const block of section.contentBlocks) {
    let currentItem: Partial<ExtractedExperience> | null = null
    let currentBullets: string[] = []

    const flushCurrentItem = () => {
      if (currentItem && (currentItem.position || currentItem.company || currentBullets.length > 0)) {
        items.push({
          company: currentItem.company?.trim() || 'Organization',
          position: currentItem.position?.trim() || 'Role',
          location: currentItem.location?.trim() || undefined,
          startDate: currentItem.startDate || undefined,
          endDate: currentItem.endDate || undefined,
          isCurrent: currentItem.isCurrent || false,
          description: [...currentBullets],
        })
      }
      currentItem = null
      currentBullets = []
    }

    for (let i = 0; i < block.lines.length; i++) {
      const line = block.lines[i]
      const text = line.text.trim()
      if (!text) continue

      let lineLeftText = text
      let lineRightText = ''
      let rightDateRange: DateRangeResult | null = null
      let rightLocation: string | null = null

      // Check for intraline segmented layout (e.g. Left: Job Title, Right: Date or Location)
      if (line.segments && line.segments.length > 1) {
        const leftSegs = line.segments.filter((s) => !s.isRightAligned)
        const rightSegs = line.segments.filter((s) => s.isRightAligned)

        if (leftSegs.length > 0) {
          lineLeftText = leftSegs.map((s) => s.text).join(' ').trim()
        }
        if (rightSegs.length > 0) {
          lineRightText = rightSegs.map((s) => s.text).join(' ').trim()
          rightDateRange = parseDateRange(lineRightText)
          const locMatch = lineRightText.match(/([A-Z][A-Za-z.'-]+(?:[ ][A-Z][A-Za-z.'-]+)*,\s*(?:[A-Z]{2}\b|[A-Z][A-Za-z]+))/i)
          if (locMatch) {
            rightLocation = locMatch[0]
          }
        }
      }

      const dateRangeInLine = rightDateRange || parseDateRange(text)
      const isBulletLine = /^[•\-*►▸▪]\s*/.test(text) || text.startsWith('- ')
      const isBold = line.style.isBold
      const hasRoleKeyword = COMMON_ROLE_TITLES.test(lineLeftText)
      const hasCompanyKeyword = COMMON_COMPANY_INDICATORS.test(lineLeftText)
      const hasDateRange = dateRangeInLine !== null

      // Location match
      const locMatch = (rightLocation ? [rightLocation] : null) || text.match(/([A-Z][A-Za-z.'-]+(?:[ ][A-Z][A-Za-z.'-]+)*,\s*(?:[A-Z]{2}\b|[A-Z][A-Za-z]+))/i)
      const location = locMatch ? locMatch[0] : null

      // 1. Bullet point item
      if (isBulletLine) {
        const cleanedBullet = text.replace(/^[•\-*►▸▪]\s*/, '').trim()
        if (cleanedBullet) {
          currentBullets.push(cleanedBullet)
        }
        continue
      }

      // 2. High-confidence Start of a New Work Entity
      const isNewEntityHeader = (isBold && (hasRoleKeyword || hasCompanyKeyword || hasDateRange)) || (hasRoleKeyword && hasDateRange)

      if (isNewEntityHeader && currentItem && (currentItem.position || currentItem.company)) {
        flushCurrentItem()
      }

      if (!currentItem) {
        currentItem = {
          position: '',
          company: '',
          location: location || undefined,
          startDate: dateRangeInLine?.start || undefined,
          endDate: dateRangeInLine?.end || undefined,
          isCurrent: dateRangeInLine?.isCurrent || false,
        }

        // Clean out dates and locations from lineLeftText
        let titleCandidate = lineLeftText
        if (dateRangeInLine?.raw) {
          titleCandidate = titleCandidate.replace(dateRangeInLine.raw, '')
        }
        if (location) {
          titleCandidate = titleCandidate.replace(location, '')
        }
        titleCandidate = titleCandidate.replace(/^[|,·•\-\s]+|[|,·•\-\s]+$/g, '').trim()

        // Check if titleCandidate has "Position at Company", "Company, Position", or "Position - Company"
        if (titleCandidate.includes(' at ')) {
          const parts = titleCandidate.split(' at ')
          currentItem.position = parts[0].trim()
          currentItem.company = parts[1].trim()
        } else if (titleCandidate.includes(' | ')) {
          const parts = titleCandidate.split(' | ')
          if (COMMON_ROLE_TITLES.test(parts[0])) {
            currentItem.position = parts[0].trim()
            currentItem.company = parts[1].trim()
          } else {
            currentItem.company = parts[0].trim()
            currentItem.position = parts[1].trim()
          }
        } else if (titleCandidate.includes(' - ') && !dateRangeInLine) {
          const parts = titleCandidate.split(' - ')
          if (COMMON_ROLE_TITLES.test(parts[0])) {
            currentItem.position = parts[0].trim()
            currentItem.company = parts[1].trim()
          } else {
            currentItem.company = parts[0].trim()
            currentItem.position = parts[1].trim()
          }
        } else if (titleCandidate.includes(',') && !location) {
          const parts = titleCandidate.split(',')
          if (COMMON_ROLE_TITLES.test(parts[0])) {
            currentItem.position = parts[0].trim()
            currentItem.company = parts.slice(1).join(',').trim()
          } else if (COMMON_ROLE_TITLES.test(parts[parts.length - 1])) {
            currentItem.position = parts[parts.length - 1].trim()
            currentItem.company = parts.slice(0, -1).join(',').trim()
          } else {
            currentItem.position = titleCandidate
          }
        } else {
          if (hasRoleKeyword || isBold) {
            currentItem.position = titleCandidate
          } else {
            currentItem.company = titleCandidate
          }
        }
        continue
      }

      // 3. Populate missing company, position, or metadata for existing entity
      if (currentItem) {
        if (dateRangeInLine && !currentItem.startDate) {
          currentItem.startDate = dateRangeInLine.start || undefined
          currentItem.endDate = dateRangeInLine.end || undefined
          currentItem.isCurrent = dateRangeInLine.isCurrent || false
        }
        if (location && !currentItem.location) {
          currentItem.location = location
        }

        let cleanText = lineLeftText
        if (dateRangeInLine?.raw) cleanText = cleanText.replace(dateRangeInLine.raw, '')
        if (location) cleanText = cleanText.replace(location, '')
        cleanText = cleanText.replace(/^[|,·•\-\s]+|[|,·•\-\s]+$/g, '').trim()

        if (cleanText) {
          if (!currentItem.company && currentItem.position && cleanText !== currentItem.position) {
            currentItem.company = cleanText
          } else if (!currentItem.position && currentItem.company && cleanText !== currentItem.company) {
            currentItem.position = cleanText
          } else if (cleanText.length > 50 || cleanText.startsWith('-') || cleanText.startsWith('•')) {
            currentBullets.push(cleanText.replace(/^[-•*►▸▪]\s*/, ''))
          } else if (currentBullets.length > 0) {
            // Append continuation to last bullet
            currentBullets[currentBullets.length - 1] += ' ' + cleanText
          } else {
            currentBullets.push(cleanText)
          }
        }
      }
    }

    flushCurrentItem()
  }

  return items
}
