import { DetectedSection } from '../sections/sectionDetector'
import { parseDateRange, DateRangeResult } from '../normalization/dates'

export interface ExtractedProject {
  name: string
  type?: string
  startDate?: string
  endDate?: string
  description: string[]
}

export function extractProjects(section?: DetectedSection): ExtractedProject[] {
  if (!section || section.contentBlocks.length === 0) return []

  const items: ExtractedProject[] = []

  for (const block of section.contentBlocks) {
    let currentItem: Partial<ExtractedProject> | null = null
    let currentBullets: string[] = []

    const flushCurrentItem = () => {
      if (currentItem && currentItem.name) {
        items.push({
          name: currentItem.name.trim(),
          type: currentItem.type?.trim() || undefined,
          startDate: currentItem.startDate || undefined,
          endDate: currentItem.endDate || undefined,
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
      let rightDateRange: DateRangeResult | null = null

      if (line.segments && line.segments.length > 1) {
        const leftSegs = line.segments.filter((s) => !s.isRightAligned)
        const rightSegs = line.segments.filter((s) => s.isRightAligned)
        if (leftSegs.length > 0) lineLeftText = leftSegs.map((s) => s.text).join(' ').trim()
        if (rightSegs.length > 0) rightDateRange = parseDateRange(rightSegs.map((s) => s.text).join(' '))
      }

      const dateRangeInLine = rightDateRange || parseDateRange(text)
      const isBulletLine = /^[•\-*►▸▪]\s*/.test(text) || text.startsWith('- ')
      const isBold = line.style.isBold
      const isThesisOrProject = /dissertation|thesis|capstone|major project|mini project|research project/i.test(text)

      if (isBulletLine) {
        const cleanBullet = text.replace(/^[•\-*►▸▪]\s*/, '').trim()
        if (cleanBullet) {
          currentBullets.push(cleanBullet)
        }
        continue
      }

      // Check if this line signals a new project title
      const isNewProjectHeader = (isBold && (isThesisOrProject || text.length < 75)) || (isThesisOrProject && dateRangeInLine !== null)

      if (isNewProjectHeader && currentItem && currentItem.name) {
        flushCurrentItem()
      }

      if (!currentItem) {
        let nameCandidate = lineLeftText
        if (dateRangeInLine?.raw) nameCandidate = nameCandidate.replace(dateRangeInLine.raw, '')
        nameCandidate = nameCandidate.replace(/^[|,·•\-\s]+|[|,·•\-\s]+$/g, '').trim()

        let projectType = ''
        if (nameCandidate.includes(' - ')) {
          const parts = nameCandidate.split(' - ')
          if (/dissertation|thesis|capstone|project/i.test(parts[1])) {
            nameCandidate = parts[0].trim()
            projectType = parts[1].trim()
          } else if (/dissertation|thesis|capstone|project/i.test(parts[0])) {
            projectType = parts[0].trim()
            nameCandidate = parts[1].trim()
          }
        } else if (isThesisOrProject) {
          projectType = nameCandidate
        }

        currentItem = {
          name: nameCandidate,
          type: projectType || undefined,
          startDate: dateRangeInLine?.start || undefined,
          endDate: dateRangeInLine?.end || undefined,
        }
        continue
      }

      if (currentItem) {
        if (dateRangeInLine && !currentItem.startDate) {
          currentItem.startDate = dateRangeInLine.start || undefined
          currentItem.endDate = dateRangeInLine.end || undefined
        }

        let cleanText = lineLeftText
        if (dateRangeInLine?.raw) cleanText = cleanText.replace(dateRangeInLine.raw, '')
        cleanText = cleanText.replace(/^[|,·•\-\s]+|[|,·•\-\s]+$/g, '').trim()

        if (cleanText) {
          if (!currentItem.type && (line.style.isItalic || /dissertation|thesis|capstone|project|guide|supervisor/i.test(cleanText))) {
            currentItem.type = cleanText
          } else if (cleanText.length > 35) {
            currentBullets.push(cleanText)
          } else if (currentBullets.length > 0) {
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
