import { DetectedSection } from '../sections/sectionDetector'
import { parseDateRange, DateRangeResult } from '../normalization/dates'

export interface ExtractedEducation {
  institution: string
  degree: string
  studyType?: string
  area?: string
  location?: string
  startDate?: string
  endDate?: string
  score?: string
}

const DEGREE_REGEX =
  /\b(m\.sc|b\.sc|b\.s\b|m\.s\b|bachelor(?:'s)?|master(?:'s)?|doctor|ph\.?d|diploma|b\.tech|m\.tech|b\.e\b|m\.e\b|higher secondary|secondary school|senior secondary|cbse|icse|matriculation|intermediate|hsc|ssc|associate degree|bba|mba|bca|mca|12th|10th)\b/i

const INSTITUTION_KEYWORDS =
  /\b(university|college|school|institute|academy|campus|vidyalaya|sansthan|polytechnic|department|faculty)\b/i

function decomposeDegree(rawDegree: string): { studyType: string; area: string } {
  const dTrimmed = rawDegree.trim()
  if (!dTrimmed) return { studyType: '', area: '' }

  const match = dTrimmed.match(DEGREE_REGEX)
  if (match) {
    const studyType = match[0]
    let area = dTrimmed
      .replace(new RegExp(`^${match[0]}[\\s,.-]+(?:in\\s+|of\\s+)?`, 'i'), '')
      .replace(/^[•\-*►▸▪\s]+|[|,·•\-\s]+$/g, '')
      .trim()
    if (area.toLowerCase() === studyType.toLowerCase()) {
      area = ''
    }
    return { studyType, area: area || dTrimmed }
  }

  return { studyType: '', area: dTrimmed }
}

export function extractEducation(section?: DetectedSection): ExtractedEducation[] {
  if (!section || section.contentBlocks.length === 0) return []

  const items: ExtractedEducation[] = []

  for (const block of section.contentBlocks) {
    let currentItem: Partial<ExtractedEducation> | null = null

    const flushCurrentItem = () => {
      if (currentItem && (currentItem.degree || currentItem.institution)) {
        const { studyType, area } = decomposeDegree(currentItem.degree || '')
        items.push({
          degree: currentItem.degree?.trim() || 'Degree',
          studyType: currentItem.studyType || studyType || undefined,
          area: currentItem.area || area || currentItem.degree?.trim() || undefined,
          institution: currentItem.institution?.trim() || 'Educational Institution',
          location: currentItem.location?.trim() || undefined,
          startDate: currentItem.startDate || undefined,
          endDate: currentItem.endDate || undefined,
          score: currentItem.score?.trim() || undefined,
        })
      }
      currentItem = null
    }

    for (let i = 0; i < block.lines.length; i++) {
      const line = block.lines[i]
      const text = line.text.trim()
      if (!text) continue

      // Check for pipe-separated table rows
      if (text.includes('|') && (DEGREE_REGEX.test(text) || INSTITUTION_KEYWORDS.test(text))) {
        flushCurrentItem()
        const parts = text.split('|').map((p) => p.trim())
        let deg = ''
        let inst = ''
        let sc = ''
        let dt: DateRangeResult | null = null

        for (const part of parts) {
          const partDates = parseDateRange(part)
          const isScore = /(?:cgpa|gpa|percentage|marks|score|\d+(\.\d+)?%)/i.test(part)

          if (partDates && !dt) {
            dt = partDates
          } else if (isScore && !sc) {
            sc = part
          } else if (DEGREE_REGEX.test(part) && !deg) {
            deg = part
          } else if (INSTITUTION_KEYWORDS.test(part) && !inst) {
            inst = part
          } else if (!deg) {
            deg = part
          } else if (!inst) {
            inst = part
          }
        }

        if (deg || inst) {
          const { studyType, area } = decomposeDegree(deg || '')
          items.push({
            degree: deg || 'Degree',
            studyType: studyType || undefined,
            area: area || deg || undefined,
            institution: inst || 'Educational Institution',
            startDate: dt?.start || undefined,
            endDate: dt?.end || undefined,
            score: sc || undefined,
          })
        }
        continue
      }

      // Check segments (left degree/institution, right date)
      let lineLeftText = text
      let rightDateRange: DateRangeResult | null = null
      if (line.segments && line.segments.length > 1) {
        const leftSegs = line.segments.filter((s) => !s.isRightAligned)
        const rightSegs = line.segments.filter((s) => s.isRightAligned)
        if (leftSegs.length > 0) lineLeftText = leftSegs.map((s) => s.text).join(' ').trim()
        if (rightSegs.length > 0) {
          rightDateRange = parseDateRange(rightSegs.map((s) => s.text).join(' '))
        }
      }

      const dateRangeInLine = rightDateRange || parseDateRange(text)
      const isDegreeLine = DEGREE_REGEX.test(lineLeftText)
      const isInstLine = INSTITUTION_KEYWORDS.test(lineLeftText) || line.style.isItalic
      const isScoreLine = /(?:(?:cgpa|gpa)\s*[:=]?\s*[\d.]+|\d+(\.\d+)?\s*%\s*(?:marks|score)?|score\s*[:=]?\s*[\d.]+%?)/i.test(text)

      // Score extraction
      let scoreStr = ''
      if (isScoreLine) {
        const sm = text.match(/(?:(?:cgpa|gpa)\s*[:=]?\s*[\d.]+(?:\s*\/\s*[\d.]+)?|\d+(\.\d+)?\s*%\s*(?:marks|score)?|score\s*[:=]?\s*[\d.]+%?)/i)
        scoreStr = sm ? sm[0] : ''
      }

      // Location extraction
      const locMatch = text.match(/([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+)*,\s*(?:[A-Z]{2}\b|[A-Z][A-Za-z]+))/i)
      const location = locMatch ? locMatch[0] : null

      // If encountering a new degree line, flush previous item
      if (isDegreeLine && currentItem && currentItem.degree) {
        flushCurrentItem()
      }

      if (!currentItem) {
        currentItem = {
          degree: isDegreeLine ? lineLeftText : '',
          institution: isInstLine && !isDegreeLine ? lineLeftText : '',
          location: location || undefined,
          startDate: dateRangeInLine?.start || undefined,
          endDate: dateRangeInLine?.end || undefined,
          score: scoreStr || undefined,
        }

        // Clean out date and score from degree/institution if needed
        if (currentItem.degree && dateRangeInLine?.raw) {
          currentItem.degree = currentItem.degree.replace(dateRangeInLine.raw, '').trim()
        }
        if (currentItem.degree && scoreStr) {
          currentItem.degree = currentItem.degree.replace(scoreStr, '').trim()
        }
        continue
      }

      // Populate into currentItem
      if (currentItem) {
        if (dateRangeInLine && !currentItem.startDate) {
          currentItem.startDate = dateRangeInLine.start || undefined
          currentItem.endDate = dateRangeInLine.end || undefined
        }
        if (scoreStr && !currentItem.score) {
          currentItem.score = scoreStr
        }
        if (location && !currentItem.location) {
          currentItem.location = location
        }

        let cleanText = lineLeftText
        if (dateRangeInLine?.raw) cleanText = cleanText.replace(dateRangeInLine.raw, '')
        if (scoreStr) cleanText = cleanText.replace(scoreStr, '')
        if (location) cleanText = cleanText.replace(location, '')
        cleanText = cleanText.replace(/^[|,·•\-\s]+|[|,·•\-\s]+$/g, '').trim()

        if (cleanText) {
          if (!currentItem.institution && (isInstLine || currentItem.degree)) {
            currentItem.institution = cleanText
          } else if (!currentItem.degree && isDegreeLine) {
            currentItem.degree = cleanText
          } else if (!currentItem.institution) {
            currentItem.institution = cleanText
          }
        }
      }
    }

    flushCurrentItem()
  }

  return items
}
