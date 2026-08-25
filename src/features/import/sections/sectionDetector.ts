import { LayoutBlock } from '../domain/blocks'
import { ReconstructedLine } from '../domain/typography'

const ROOT_SECTION_LEXICON = new Map<string, RegExp>([
  ['experience', /^(work\s*experience|professional\s*experience|employment(\s*history)?|work\s*history|experience|career\s*history|internships?|practical\s*experience)$/i],
  ['education', /^(education|academic\s*(background|history|record|qualifications?|credentials?|details)|academic\s*education|qualifications?|educational\s*qualifications?|scholastic\s*record)$/i],
  ['skills', /^(technical\s*skills|core\s*competencies|key\s*skills|skills(\s*&.*)?|technologies|technical\s*expertise|instruments?|instrumental\s*skills|laboratory\s*techniques?|tools\s*(&|and)\s*technologies)$/i],
  ['projects', /^(projects?|personal\s*projects|academic\s*projects?|key\s*projects|dissertations?|major\s*projects|selected\s*projects)$/i],
  ['publications', /^(publications?|research\s*papers?|conference\s*proceedings?|journal\s*articles?)$/i],
  ['certifications', /^(certifications?|licen[sc]es?|certificates?|courses\s*(&|and)\s*certifications?|workshops?)$/i],
  ['awards', /^(awards?|honou?rs|achievements|scholastic\s*achievements|accomplishments)$/i],
  ['summary', /^(summary|professional\s*summary|profile|career\s*objective|executive\s*summary|about\s*me)$/i],
  ['languages', /^(languages?(\s*known|\s*proficiency)?|known\s*languages?|language\s*skills)$/i],
  ['declaration', /^(declarations?|undertaking|confirmatory\s*declaration)$/i],
  ['custom', /^(personal\s*details|biodata|co-curricular\s*activities|memberships?|patents?)$/i],
])

const FORBIDDEN_HEADER_PUNCTUATION = /[.,;!?@|(){}[\]_\\/]/
const ENTITY_SUBSTRING_EXCLUSIONS = /\b(inc|corp|ltd|gpa|cgpa|engineer|developer|manager|analyst|assistant|associate|lead|student|b\.sc|m\.sc|ph\.d|bachelor|master|university|college|school|institute|present|current)\b/i

export interface SectionHeaderMatch {
  isValid: boolean
  canonicalKey?: string
  matchedTitle?: string
  confidence: number
}

/**
 * Multi-factor section validation combining lexical matching, length constraints (<= 4 words, <= 45 chars),
 * font rank ratio (>= 1.15 * fBody), and casing/isolation checks.
 */
export function isTrueSectionHeader(
  line: ReconstructedLine,
  fBody: number
): SectionHeaderMatch {
  const rawText = line.text.trim()
  const cleanText = rawText.replace(/[:•·\-_]+\s*$/, '').trim()

  // 1. Length and Token Count Constraints: Section headers are concise (1 to 4 words, <= 45 chars)
  if (!cleanText || cleanText.length < 3 || cleanText.length > 45) {
    return { isValid: false, confidence: 0 }
  }

  const words = cleanText.split(/\s+/).filter(Boolean)
  if (words.length > 4) {
    return { isValid: false, confidence: 0 }
  }

  // 2. Strict Punctuation & Substring Exclusions (Prevents sentences, bullets, contact lines)
  if (FORBIDDEN_HEADER_PUNCTUATION.test(cleanText) || ENTITY_SUBSTRING_EXCLUSIONS.test(cleanText)) {
    return { isValid: false, confidence: 0 }
  }

  // 3. Document Banner/Header Guard (e.g., "CURRICULUM VITAE", "RESUME", "PAGE 1")
  if (/^(curriculum\s*vitae|resume|biodata|page\s*\d+(\s*of\s*\d+)?)$/i.test(cleanText)) {
    return { isValid: false, confidence: 0 }
  }

  // 4. Lexicon Matching
  let matchedKey: string | null = null
  for (const [key, regex] of ROOT_SECTION_LEXICON.entries()) {
    if (regex.test(cleanText)) {
      matchedKey = key
      break
    }
  }

  // 5. Visual Hierarchy & Typography Scoring
  const fontSize = line.style.fontSize
  const isBold = line.style.isBold
  const isUpper = cleanText === cleanText.toUpperCase() && /[A-Z]/.test(cleanText)
  const fontRatio = fontSize / Math.max(1, fBody)

  let score = 0

  if (matchedKey) score += 0.50
  if (fontRatio >= 1.15) score += 0.25
  if (isBold) score += 0.15
  if (isUpper) score += 0.10
  if (line.spans.length <= 3) score += 0.10

  // If level indicates rank 1 or 2 document header/name without matching section keywords, reject
  if (line.style.relativeLevel >= 5 && !matchedKey) {
    return { isValid: false, confidence: 0 }
  }

  const isValid = score >= 0.70

  return {
    isValid,
    canonicalKey: isValid ? (matchedKey || `custom:${cleanText}`) : undefined,
    matchedTitle: isValid ? cleanText : undefined,
    confidence: Math.min(1.0, score),
  }
}

export interface DetectedSection {
  key: string
  rawHeading: string
  headingBlock: LayoutBlock
  contentBlocks: LayoutBlock[]
}

export function detectSections(blocks: LayoutBlock[], bodyFontSize: number = 10): DetectedSection[] {
  const sections: DetectedSection[] = []
  let currentSection: DetectedSection | null = null

  for (const block of blocks) {
    if (block.lines.length === 0) continue

    const firstLine = block.lines[0]
    const textTrimmed = firstLine.text.trim()

    // 1. Guard against Document Headers / Banners / Page Markers (Never consider as sections)
    if (/^(curriculum\s*vitae|resume|biodata|bio-data|c\.?v\.?|page\s*\d+(\s*of\s*\d+)?)$/i.test(textTrimmed)) {
      block.primaryRole = 'DOCUMENT_HEADER'
      block.sectionKey = 'header'
      continue
    }

    // 2. Perform strict multi-factor section header evaluation
    const match = isTrueSectionHeader(firstLine, bodyFontSize)

    if (match.isValid && match.canonicalKey) {
      block.primaryRole = 'SECTION_HEADING'
      block.roleConfidence = match.confidence

      const key = match.canonicalKey
      block.sectionKey = key

      currentSection = {
        key,
        rawHeading: match.matchedTitle || textTrimmed,
        headingBlock: block,
        contentBlocks: [],
      }
      sections.push(currentSection)
    } else {
      if (firstLine.style.relativeLevel >= 5) {
        block.primaryRole = firstLine.style.relativeLevel >= 6 ? 'DOCUMENT_HEADER' : 'DOCUMENT_NAME'
        block.sectionKey = 'header'
      } else if (currentSection) {
        block.sectionKey = currentSection.key
        currentSection.contentBlocks.push(block)
      } else {
        block.sectionKey = 'header'
      }
    }
  }

  return sections
}
