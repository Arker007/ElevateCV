import type { SectionBlock } from '../domain/types'
import type { ResumeContent } from '@/core/types/document'
import { uid } from '@/shared/utils'

const DEGREE_RE = /\b(bachelor|master|ph\.?d|b\.?s\.?|m\.?s\.?|b\.?tech|m\.?tech|associate|diploma|b\.?a\.?|m\.?a\.?|degree)\b/i
const GPA_RE = /\b(gpa|cgpa|grade|score)?\s*[:=]?\s*([0-4]\.\d{1,2}\s*\/\s*4\.0|[0-9]\.\d{1,2}\s*\/\s*10\.0|\d{1,2}\.\d%?)\b/i
const YEAR_RE = /\b(19\d\d|20\d\d)\b/

export function extractEducation(eduSection: SectionBlock): NonNullable<ResumeContent['education']> {
  const entries: NonNullable<ResumeContent['education']> = []
  let currentEdu: NonNullable<ResumeContent['education']>[number] | null = null

  for (const block of eduSection.blocks) {
    const text = block.text.trim()
    if (!text) continue

    const hasDegree = DEGREE_RE.test(text)
    const yearMatch = text.match(YEAR_RE)
    const gpaMatch = text.match(GPA_RE)

    if (hasDegree || block.kind === 'heading' || (currentEdu === null && block.lines[0]?.isBold)) {
      if (currentEdu) {
        entries.push(currentEdu)
      }

      let institution = text
      let studyType = 'Degree'
      let endDate = yearMatch ? yearMatch[1] : ''
      let score = gpaMatch ? gpaMatch[0] : ''

      if (/[|—–-]/.test(text)) {
        const parts = text.split(/[|—–-]/).map((s) => s.trim())
        institution = parts[0] || ''
        studyType = parts[1] || 'Degree'
      }

      currentEdu = {
        id: uid(),
        institution: institution || 'University / College',
        url: '',
        studyType: studyType || 'Degree',
        area: '',
        startDate: '',
        endDate,
        score,
        summary: '',
        location: '',
        courses: [],
      }
    } else if (currentEdu) {
      if (gpaMatch && !currentEdu.score) {
        currentEdu.score = gpaMatch[0]
      } else if (text.length < 80) {
        currentEdu.courses?.push(text)
      }
    }
  }

  if (currentEdu) {
    entries.push(currentEdu)
  }

  return entries
}
