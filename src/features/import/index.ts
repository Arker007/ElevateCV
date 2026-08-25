/**
 * Local PDF resume import — public API. 100% in-browser: the file is read with
 * FileReader/ArrayBuffer and parsed with pdf.js; nothing is uploaded. This whole
 * module (and pdf.js) is lazy-loaded, so it only downloads when a user actually
 * imports a résumé.
 */
import type { ResumeContent } from '@/core/types/document'
import { uid } from '@/shared/utils'
import { buildLayoutGraph, type BuildOptions } from './layoutGraph'
import { parseLayout, type ImportResult } from './parse'
import { extractRawSpansFromPdf } from './extraction/rawSpans'
import { buildLinesFromSpans } from './layout/lineBuilder'
import { analyzeTypography } from './typography/fontHierarchy'
import { partitionPageIntoColumns, LayoutColumn } from './layout/columnDetector'
import { buildBlocksFromColumns } from './layout/blockBuilder'
import { detectSections } from './sections/sectionDetector'
import { extractContact } from './extractors/contact'
import { extractExperience } from './extractors/experience'
import { extractEducation } from './extractors/education'
import { extractProjects } from './extractors/projects'
import { extractSkills } from './extractors/skills'
import { generateDiagnosticSnapshot } from './debug/visualizer'
import { auditAndSanitizeResumeContent } from './normalization/sanity'

export type { ImportResult } from './parse'

export interface ImportOptions {
  /** Disable the OCR fallback for no-text/scanned pages (default: enabled). */
  ocr?: boolean
  /** Progress for the (slow) OCR phase — e.g. to drive a toast. */
  onOcrProgress?: BuildOptions['onOcrProgress']
  /** Filename hint (auto-read from a File) used to recover a missing name. */
  fileName?: string
}

const FILE_NONAME =
  /^(resume|cv|curriculum|vitae|final|draft|updated?|latest|copy|new|old|data|analyst|engineer|developer|manager|consultant|software|senior|junior|lead|intern|specialist|architect|designer|scientist|administrator|security|cyber|professional|profile|portfolio)$/i

/**
 * Derive a name from a filename like "Dadi_Saikumar_Resume.pdf" → "Dadi Saikumar"
 */
function nameFromFilename(fn: string): string {
  const base = fn
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\b(?:19|20)\d{2}\b/g, ' ')
    .replace(/\bv?\d+\b/gi, ' ')
  const tokens = base.split(/\s+/).filter(Boolean).filter((t) => !FILE_NONAME.test(t))
  if (tokens.length < 2 || tokens.length > 4) return ''
  if (!tokens.every((t) => /^[A-Za-z][A-Za-z'’.-]*$/.test(t) && t.length >= 2)) return ''
  return tokens.map((t) => t[0].toUpperCase() + t.slice(1).toLowerCase()).join(' ')
}

export async function importResumeFromPdf(file: File | ArrayBuffer, opts: ImportOptions = {}): Promise<ImportResult> {
  const buffer = file instanceof File ? await file.arrayBuffer() : file

  try {
    // 1. Raw Span Extraction
    const rawSpans = await extractRawSpansFromPdf(buffer)
    if (rawSpans.length === 0) {
      throw new Error('No raw text spans extracted; falling back to graph OCR')
    }

    // 2. Spatial Gutter & Column Segmentation FIRST (Prevents cross-column Y-axis mixing)
    const columnSpanGroups = partitionPageIntoColumns(rawSpans)

    // 3. Per-Column Line Reconstruction & Layout Construction
    const columns: LayoutColumn[] = []
    let allStyledLines: ReturnType<typeof analyzeTypography>['lines'] = []
    let globalMedianBody = 10
    let globalStyleClusters: ReturnType<typeof analyzeTypography>['styleClusters'] = new Map()

    for (let cIdx = 0; cIdx < columnSpanGroups.length; cIdx++) {
      const colSpans = columnSpanGroups[cIdx]
      if (colSpans.length === 0) continue

      const colLines = buildLinesFromSpans(colSpans)
      const { lines: styledColLines, medianBodyFont, styleClusters } = analyzeTypography(colLines)

      globalMedianBody = medianBodyFont
      globalStyleClusters = styleClusters
      allStyledLines.push(...styledColLines)

      let minX = Infinity
      let maxX = -Infinity
      for (const l of styledColLines) {
        minX = Math.min(minX, l.boundingBox.x)
        maxX = Math.max(maxX, l.boundingBox.x + l.boundingBox.width)
      }

      const page = colSpans[0]?.page || 1
      const col: LayoutColumn = {
        id: `page_${page}_col_${cIdx}`,
        page,
        minX: isFinite(minX) ? minX : 0,
        maxX: isFinite(maxX) ? maxX : 600,
        lines: styledColLines,
      }
      columns.push(col)
    }

    // 4. Block Construction across Isolated Column Streams
    const blocks = buildBlocksFromColumns(columns)

    // 5. Multi-Factor Section Detection (Deterministic Sequence Traversal)
    const sections = detectSections(blocks, globalMedianBody)

    // Diagnostics
    generateDiagnosticSnapshot(allStyledLines, globalMedianBody, globalStyleClusters, columns, sections)

    // 6. Contextual Extraction
    const headerBlocks = blocks.filter((b) => b.sectionKey === 'header' || b.primaryRole === 'DOCUMENT_NAME' || b.primaryRole === 'CONTACT')
    const contact = extractContact(headerBlocks.length > 0 ? headerBlocks : blocks.slice(0, 3))

    const expSec = sections.find((s) => s.key === 'experience')
    const eduSec = sections.find((s) => s.key === 'education')
    const projSec = sections.find((s) => s.key === 'projects')
    const skillSections = sections.filter((s) => s.key === 'skills' || s.key === 'languages')
    const summarySec = sections.find((s) => s.key === 'summary')

    const customSections = sections.filter(
      (s) => !['experience', 'education', 'projects', 'skills', 'languages', 'summary'].includes(s.key)
    )

    // Work / Experience
    const extractedWork = extractExperience(expSec).map((w) => ({
      id: uid(),
      name: w.company,
      position: w.position,
      location: w.location || '',
      url: '',
      startDate: w.startDate || '',
      endDate: w.endDate || '',
      summary: '',
      highlights: w.description,
    }))

    // Education
    const extractedEdu = extractEducation(eduSec).map((e) => ({
      id: uid(),
      institution: e.institution,
      area: e.area || e.degree,
      studyType: e.studyType || '',
      location: e.location || '',
      startDate: e.startDate || '',
      endDate: e.endDate || '',
      score: e.score || '',
      summary: '',
      courses: [],
    }))

    // Projects
    const extractedProjects = extractProjects(projSec).map((p) => ({
      id: uid(),
      name: p.name,
      description: p.type || '',
      url: '',
      startDate: p.startDate || '',
      endDate: p.endDate || '',
      highlights: p.description,
      keywords: [],
    }))

    // Skills
    const skillsData = extractSkills(skillSections)
    const skillsList = []
    if (skillsData.technical.length > 0) {
      skillsList.push({ id: uid(), name: 'Technical Skills', level: '', keywords: skillsData.technical })
    }
    if (skillsData.instruments.length > 0) {
      skillsList.push({ id: uid(), name: 'Instruments & Techniques', level: '', keywords: skillsData.instruments })
    }
    if (skillsData.tools.length > 0) {
      skillsList.push({ id: uid(), name: 'Tools & Platforms', level: '', keywords: skillsData.tools })
    }

    // Languages
    const languagesList = skillsData.languages.map((l) => ({
      id: uid(),
      language: l,
      fluency: '',
    }))

    // Custom sections
    const customList = customSections.map((cs) => {
      const items = cs.contentBlocks.map((b) => {
        const text = b.lines.map((l) => l.text).join('\n')
        return {
          id: uid(),
          name: b.lines[0]?.text || 'Detail',
          subtitle: '',
          date: '',
          location: '',
          url: '',
          summary: text,
          highlights: [],
        }
      })

      return {
        id: uid(),
        name: cs.rawHeading,
        items,
      }
    })

    // Summary text
    let summaryText = ''
    if (summarySec && summarySec.contentBlocks.length > 0) {
      summaryText = summarySec.contentBlocks
        .map((b) => b.lines.map((l) => l.text).join(' '))
        .join('\n')
    }

    const profiles = []
    if (contact.linkedin.value) {
      profiles.push({ id: uid(), network: 'LinkedIn', username: '', url: contact.linkedin.value })
    }
    if (contact.github.value) {
      profiles.push({ id: uid(), network: 'GitHub', username: '', url: contact.github.value })
    }

    let candidateName = contact.name.value || ''
    if (!candidateName) {
      const fname = opts.fileName ?? (file instanceof File ? file.name : '')
      const n = fname && nameFromFilename(fname)
      if (n) candidateName = n
    }

    const content: ResumeContent = {
      basics: {
        name: candidateName,
        label: contact.label.value || '',
        image: '',
        email: contact.email.value || '',
        phone: contact.phone.value || '',
        url: contact.url.value || '',
        summary: summaryText,
        location: contact.location.value
          ? {
              city: contact.location.value.split(',')[0]?.trim() || '',
              region: contact.location.value.split(',')[1]?.trim() || '',
            }
          : {},
        profiles,
      },
      work: extractedWork,
      education: extractedEdu,
      projects: extractedProjects,
      skills: skillsList,
      languages: languagesList,
      awards: [],
      certificates: [],
      publications: [],
      interests: [],
      references: [],
      volunteer: [],
      custom: customList,
    }

    const auditedContent = auditAndSanitizeResumeContent(content)

    const headingsMap: Record<string, string> = {}
    for (const s of sections) {
      headingsMap[s.key] = s.rawHeading
    }

    return {
      content: auditedContent,
      sectionsDetected: sections.length,
      itemCount: rawSpans.length,
      meta: {
        pages: Math.max(...rawSpans.map((s) => s.page), 1),
        chars: rawSpans.reduce((acc, s) => acc + s.text.length, 0),
        sections: sections.map((s) => s.key),
        headings: headingsMap,
        lowText: false,
        ocrPages: [],
        ocrEngineFailed: false,
      },
    } as unknown as ImportResult
  } catch (err) {
    console.warn('[importResumeFromPdf] Visual hierarchy pipeline error, engaging fallback:', err)
    const graph = await buildLayoutGraph(file, { ocr: opts.ocr, onOcrProgress: opts.onOcrProgress })
    const result = parseLayout(graph)
    if (!result.content.basics.name) {
      const fname = opts.fileName ?? (file instanceof File ? file.name : '')
      const n = fname && nameFromFilename(fname)
      if (n) result.content.basics.name = n
    }
    return result
  }
}

/** Convenience: returns just the content (for the create flow). */
export async function pdfToResumeContent(file: File): Promise<ResumeContent> {
  return (await importResumeFromPdf(file)).content
}
