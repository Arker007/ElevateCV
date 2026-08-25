import type {
  LayoutDocument,
  LayoutBlock,
  SectionBlock,
  SectionDocument,
  RegionKind,
} from '../domain/types'

/* ----------------------------------------------------------- Lexicon Definitions */

export const HEAD_PHRASES: { key: string; re: RegExp }[] = [
  {
    key: 'work',
    re: /^(work\s*experience|professional\s*experience|employment(\s*history)?|work\s*history|experience|career(\s*history)?|professional\s*background|relevant\s*experience|internships?|practical\s*experience)\b/i,
  },
  {
    key: 'education',
    re: /^(education|academic\s*(background|history|record|qualifications?|credentials?|degrees?|preparation|details)|academic\s+education|qualifications?|educational\s*qualifications?|scholastic\s*record|coursework|relevant\s*coursework)\b/i,
  },
  {
    key: 'skills',
    re: /^(technical\s*skills|core\s*(skills|competenc\w*)|key\s*skills|skills(\s*[,&].*)?|technolog\w*|tech(nical)?\s*stack|technical\s*expertise|tools\s*(&|and)\s*platforms|technologies\s*(&|and)\s*tools|soft\s*skills|expertise|areas\s*of\s*expertise|competenc\w*|proficienc\w*|programming\s*languages?|tools\s*(&|and)\s*technologies|instruments?|instrumental\s*skills|laboratory\s*analysis)\b/i,
  },
  {
    key: 'projects',
    re: /^(projects?|personal\s*projects|key\s*projects|selected\s*projects|academic\s*projects?|major\s*projects|side\s*projects|portfolio|featured\s*projects)\b/i,
  },
  {
    key: 'certificates',
    re: /^(certifications?(\s*[,&].*)?|licen[sc]es?|certificates?|courses\s*(&|and)\s*certifications?|certifications?\s*(&|and)\s*licen[sc]es?|licen[sc]es?\s*(&|and)\s*certifications?)\b/i,
  },
  {
    key: 'awards',
    re: /^(awards?(\s*[,&].*)?|honou?rs|achievements|accomplishments|key\s*achievements|honors\s*(&|and)\s*awards|scholastic\s*achievements)\b/i,
  },
  { key: 'publications', re: /^(publications?|research(\s*papers?)?|conference\s*papers?)\b/i },
  {
    key: 'volunteer',
    re: /^(volunteer\w*|community\s*service|social\s*work|leadership\s*(&|and)\s*volunteering)\b/i,
  },
  {
    key: 'languages',
    re: /^(languages?(\s*known|\s*proficiency)?|known\s*languages?|language\s*skills)\b/i,
  },
  { key: 'interests', re: /^(interests|hobbies(\s*(&|and)\s*interests)?|extracurricular\s*interests)\b/i },
  { key: 'references', re: /^(references?|referees?)\b/i },
  {
    key: 'summary',
    re: /^(summary|professional\s*summary|profile|objective|career\s*objective|executive\s*summary|about(\s*me)?|career\s*profile)\b/i,
  },
  {
    key: 'custom:Declaration',
    re: /^(declarations?|confirmatory\s*declaration|declaration\s*of\s*truth|self\s*declaration|undertaking)\b/i,
  },
  {
    key: 'custom:Personal Details',
    re: /^(personal\s*(details|information|profile|data|dossier)|bio\s*data|biodata)\b/i,
  },
  {
    key: 'custom:Training',
    re: /^(training(\s*(&|and)\s*certifications?)?|workshops?|vocational\s*training|industrial\s*training)\b/i,
  },
  {
    key: 'custom:Activities',
    re: /^((extra|co)[-\s]?curricular\s*activities|activities|leadership(\s*experience)?|student\s*activities)\b/i,
  },
  {
    key: 'custom:Memberships',
    re: /^(memberships?|affiliations?|professional\s*memberships?|professional\s*affiliations?|associations?)\b/i,
  },
  { key: 'custom:Patents', re: /^(patents?|intellectual\s*property)\b/i },
  { key: 'custom:Strengths', re: /^(key\s*strengths|strengths|core\s*strengths)\b/i },
  {
    key: 'custom:Additional Information',
    re: /^(additional\s*(information|details|notes)|miscellaneous|other\s*information)\b/i,
  },
]

export const CONTAIN_KEYWORDS: { key: string; re: RegExp }[] = [
  { key: 'work', re: /\b(experience|employment|work history)\b/i },
  { key: 'education', re: /\beducation\b/i },
  { key: 'skills', re: /\b(skills|competenc\w*|expertise|technolog\w*|proficienc\w*)\b/i },
  { key: 'projects', re: /\bprojects?\b/i },
  { key: 'certificates', re: /\b(certificat\w*|licen[sc]e)\b/i },
  { key: 'awards', re: /\b(awards?|honou?rs|accomplishments|achievements)\b/i },
  { key: 'publications', re: /\bpublications?\b/i },
  { key: 'languages', re: /\blanguages?\b/i },
  { key: 'interests', re: /\b(interests|hobbies)\b/i },
  { key: 'references', re: /\b(references?|referees?)\b/i },
  { key: 'summary', re: /\b(summary|objective)\b/i },
  { key: 'custom:Declaration', re: /\b(declaration)\b/i },
  { key: 'custom:Personal Details', re: /\b(personal details|personal information|biodata)\b/i },
  { key: 'custom:Training', re: /\b(training|workshops?)\b/i },
  { key: 'custom:Activities', re: /\b(curricular activities|extracurricular)\b/i },
  { key: 'custom:Memberships', re: /\b(memberships?|affiliations?)\b/i },
  { key: 'custom:Patents', re: /\bpatents?\b/i },
]

export const DOCUMENT_HEADER_BANNERS = [
  /^(curriculum\s*vitae|resume|biodata|bio-data|c\.?v\.?)$/i,
  /^page\s*\d+(\s*of\s*\d+)?$/i,
  /^(header|contact\s*information|contact\s*details)$/i,
]

export interface HeadingScore {
  canonicalKey: string
  title: string
  confidence: number
}

/**
 * Evaluates a LayoutBlock using multi-signal scoring (Lexical + Typography + Geometry + Isolation).
 */
export function scoreHeadingCandidate(
  block: LayoutBlock,
  bodyFontSize: number,
  targetSectionFontSize: number | null = null
): HeadingScore | null {
  const text = block.text.replace(/[:•·]\s*$/, '').trim()
  if (!text || text.length > 55) return null

  // 1. Header guard: DO NOT consider document headers / banners / page titles as sections
  if (DOCUMENT_HEADER_BANNERS.some((re) => re.test(text))) {
    return null
  }

  // 2. Contact line guard (emails/URLs are not headings)
  if (/@|https?:|\.com\b/i.test(text)) return null

  // Declaration phrase guard
  if (/^I(\s+[\w.]+)*\s+hereby\s+declare\b/i.test(text) || /^I\s+solemnly\s+declare\b/i.test(text)) {
    return { canonicalKey: 'custom:Declaration', title: text, confidence: 0.95 }
  }

  // 3. Lexical Score
  let sLexical = 0
  let matchedKey: string | null = null

  for (const hp of HEAD_PHRASES) {
    if (hp.re.test(text)) {
      sLexical = 1.0
      matchedKey = hp.key
      break
    }
  }

  if (sLexical === 0) {
    for (const ck of CONTAIN_KEYWORDS) {
      if (ck.re.test(text)) {
        sLexical = 0.75
        matchedKey = ck.key
        break
      }
    }
  }

  // 4. Typography Score
  const maxLineSize = Math.max(...block.lines.map((l) => l.fontSize), 0)
  const isBold = block.lines.some((l) => l.isBold)
  const isUpper = text.length > 2 && text === text.toUpperCase()

  // Target font size is Rank 3 in size (or designated section font size)
  const isTargetSizeAndBold = targetSectionFontSize !== null &&
    Math.abs(maxLineSize - targetSectionFontSize) < 0.6 &&
    isBold

  if (isTargetSizeAndBold) {
    if (matchedKey) {
      let title = text
      if (matchedKey.startsWith('custom:')) {
        title = matchedKey.replace(/^custom:/, '')
      }
      return { canonicalKey: matchedKey, title, confidence: 1.0 }
    }

    const BODY_CONTENT_INDICATORS = /\b(inc|corp|ltd|university|college|school|gpa|gpa:|engineer|developer|manager|analyst|consultant|associate|lead|senior|junior|intern|director|officer|specialist|student|b\.s\.|m\.s\.|ph\.d\.|bachelor|master|doctorate|curriculum|resume|cv)\b/i
    const HEADING_FORBIDDEN_CHARS = /[@|()\[\]_]/
    const HAS_YEAR = /\b(19|20)\d{2}\b/

    if (
      text.length >= 3 &&
      !/[.,;!?]$/.test(text) &&
      !BODY_CONTENT_INDICATORS.test(text) &&
      !HEADING_FORBIDDEN_CHARS.test(text) &&
      !HAS_YEAR.test(text)
    ) {
      const customTitle = cleanHeadingTitle(text)
      return {
        canonicalKey: `custom:${customTitle}`,
        title: customTitle,
        confidence: 0.95,
      }
    }
  }

  // Fallback multi-signal scoring
  let sTypography = 0
  if (maxLineSize >= bodyFontSize * 1.12) sTypography += 0.5
  if (isBold) sTypography += 0.3
  if (isUpper) sTypography += 0.2
  sTypography = Math.min(1.0, sTypography)

  // 5. Isolation & Length Score
  let sIsolation = 0
  if (text.length <= 35) sIsolation += 0.6
  if (block.lines.length === 1) sIsolation += 0.4

  // 6. Geometry Score (Left margin alignment)
  const sGeometry = block.x < 120 ? 1.0 : 0.6

  // Total Confidence Calculation
  const totalConfidence = Math.round((0.45 * sLexical + 0.25 * sTypography + 0.15 * sIsolation + 0.15 * sGeometry) * 100) / 100

  const requiredConfidence = targetSectionFontSize !== null ? 0.75 : 0.45
  if (matchedKey && totalConfidence >= requiredConfidence) {
    let title = text
    if (matchedKey.startsWith('custom:')) {
      title = matchedKey.replace(/^custom:/, '')
    }
    return { canonicalKey: matchedKey, title, confidence: totalConfidence }
  }

  if (targetSectionFontSize === null) {
    const BODY_CONTENT_INDICATORS = /\b(inc|corp|ltd|university|college|school|gpa|gpa:|engineer|developer|manager|analyst|consultant|associate|lead|senior|junior|intern|director|officer|specialist|student|b\.s\.|m\.s\.|ph\.d\.|bachelor|master|doctorate|curriculum|resume|cv)\b/i
    const HEADING_FORBIDDEN_CHARS = /[@|()\[\]_]/
    const HAS_YEAR = /\b(19|20)\d{2}\b/

    if (
      sTypography + sIsolation >= 1.5 &&
      text.length >= 3 &&
      !/[.,;!?]$/.test(text) &&
      !BODY_CONTENT_INDICATORS.test(text) &&
      !HEADING_FORBIDDEN_CHARS.test(text) &&
      !HAS_YEAR.test(text)
    ) {
      const customTitle = cleanHeadingTitle(text)
      return {
        canonicalKey: `custom:${customTitle}`,
        title: customTitle,
        confidence: Math.round((0.5 * sTypography + 0.5 * sIsolation) * 100) / 100,
      }
    }
  }

  return null
}

function cleanHeadingTitle(raw: string): string {
  return raw
    .replace(/^[^a-zA-Z0-9]+/, '')
    .replace(/[:•·-]+\s*$/, '')
    .trim()
}

/**
 * Segments a LayoutDocument into a SectionDocument containing classified SectionBlocks
 * and unclassified blocks.
 */
export function segmentSections(layoutDoc: LayoutDocument): SectionDocument {
  const sections: SectionBlock[] = []
  const unclassifiedBlocks: LayoutBlock[] = []

  // 1. Gather all font sizes across the document
  const allLines = (layoutDoc.allBlocks || []).flatMap((b) => b.lines)
  const boldLines = allLines.filter((l) => l.isBold)
  const boldSizes = boldLines.map((l) => Math.round(l.fontSize * 10) / 10)
  let uniqueSizes = Array.from(new Set(boldSizes)).sort((a, b) => b - a)

  if (uniqueSizes.length === 0) {
    const allSizes = allLines.map((l) => Math.round(l.fontSize * 10) / 10)
    uniqueSizes = Array.from(new Set(allSizes)).sort((a, b) => b - a)
  }

  // Cluster distinct font tiers
  const clusteredTiers: number[] = []
  for (const s of uniqueSizes) {
    if (!clusteredTiers.some((t) => Math.abs(t - s) < 0.6)) {
      clusteredTiers.push(s)
    }
  }
  clusteredTiers.sort((a, b) => b - a)

  // 2. Identify Rank 3 in font size as the section heading target
  let targetSectionFontSize: number | null = null

  if (clusteredTiers.length >= 3) {
    // Rank 1 = Document Header (e.g. CURRICULUM VITAE)
    // Rank 2 = Candidate Full Name / Title
    // Rank 3 = Section Heading Target
    targetSectionFontSize = clusteredTiers[2]
  } else if (clusteredTiers.length === 2) {
    targetSectionFontSize = clusteredTiers[1] > layoutDoc.bodyFontSize * 1.05 ? clusteredTiers[1] : clusteredTiers[0]
  } else if (clusteredTiers.length === 1) {
    targetSectionFontSize = clusteredTiers[0]
  }

  console.log(`\n--- [PDF Parser: Document Metrics] ---`)
  console.log(`* Body Font Size: ${layoutDoc.bodyFontSize} pt`)
  console.log(`* Font Size Tiers (Descending): ${clusteredTiers.join(', ')} pt`)
  console.log(`* Rank 1 Font (Document Header Target): ${clusteredTiers[0] || 'N/A'} pt`)
  console.log(`* Rank 2 Font (Candidate Name Target): ${clusteredTiers[1] || 'N/A'} pt`)
  console.log(`* Rank 3 Font (Section Heading Target): ${targetSectionFontSize || 'N/A'} pt`)
  console.log(`--------------------------------------\n`)

  const basicsSection: SectionBlock = {
    id: 'sec_basics',
    canonicalKey: 'basics',
    title: 'Header & Contact',
    blocks: [],
    confidence: 1.0,
    regionKind: 'header',
  }

  sections.push(basicsSection)
  let currentSection = basicsSection
  let lastRegionKind: RegionKind | null = null

  const pages = layoutDoc.pages && layoutDoc.pages.length > 0 ? layoutDoc.pages : [
    {
      pageNumber: 1,
      regions: [
        {
          id: 'p1_reg_all',
          kind: 'main' as RegionKind,
          pageNumber: 1,
          blocks: layoutDoc.allBlocks || [],
          x: 0,
          top: 0,
          width: 0,
          height: 0,
        }
      ]
    }
  ]

  console.log(`--- [PDF Parser: Section Segregation Logs] ---`)

  for (const page of pages) {
    for (const region of page.regions) {
      if (region.kind === 'footer') {
        console.log(`[Footer Region] Ignored ${region.blocks.length} footer block(s) on Page ${page.pageNumber}.`)
        unclassifiedBlocks.push(...region.blocks)
        continue
      }

      if (lastRegionKind !== null && region.kind !== lastRegionKind) {
        console.log(`[Region Transition] Moved from [${lastRegionKind}] to [${region.kind}]. Resetting active section to basics.`)
        currentSection = basicsSection
      }
      lastRegionKind = region.kind

      for (const block of region.blocks) {
        const headingScore = scoreHeadingCandidate(block, layoutDoc.bodyFontSize, targetSectionFontSize)

        if (headingScore) {
          const maxLineSize = Math.max(...block.lines.map((l) => l.fontSize), 0)
          const isBold = block.lines.some((l) => l.isBold)
          console.log(`  [HEADING MATCHED] "${block.text.trim()}"`)
          console.log(`    -> Font Size: ${maxLineSize.toFixed(1)}pt (Target: ${targetSectionFontSize?.toFixed(1)}pt), Bold: ${isBold}`)
          console.log(`    -> Classified Key: "${headingScore.canonicalKey}", Title: "${headingScore.title}"`)

          currentSection = {
            id: `sec_${sections.length}_${headingScore.canonicalKey.replace(/[^a-zA-Z0-9]/g, '_')}`,
            canonicalKey: headingScore.canonicalKey,
            title: headingScore.title,
            headingBlock: block,
            blocks: [],
            confidence: headingScore.confidence,
            regionKind: region.kind,
          }
          sections.push(currentSection)
        } else {
          const maxLineSize = Math.max(...block.lines.map((l) => l.fontSize), 0)
          const isBold = block.lines.some((l) => l.isBold)
          const snippet = block.text.trim().substring(0, 60) + (block.text.trim().length > 60 ? '...' : '')
          
          if (block.text.trim()) {
            console.log(`  [Block Content] "${snippet}" (Font: ${maxLineSize.toFixed(1)}pt, Bold: ${isBold}) assigned to section [${currentSection.canonicalKey}]`)
          }
          currentSection.blocks.push(block)
        }
      }
    }
  }

  console.log(`----------------------------------------------\n`)

  return {
    sections: sections.filter((s) => s.blocks.length > 0 || s.headingBlock !== undefined),
    unclassifiedBlocks,
  }
}
