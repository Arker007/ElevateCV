/**
 * Import/export. Files are valid JSON Resume documents (content at top level)
 * with ElevateCV visual metadata namespaced under `meta.elevatecv`, so exports
 * round-trip with the wider JSON Resume ecosystem. Import is defensive: a single
 * bad field or item never throws away the whole resume.
 */
import { z } from 'zod'
import { uid, downloadBlob, resumeFilename } from '@/shared/utils'
import { ResumeContentSchema, type JsonResumeExport, type ResumeDocument } from '@/core/types/document'
import {
  BasicsSchema,
  WorkSchema,
  VolunteerSchema,
  EducationSchema,
  AwardSchema,
  CertificateSchema,
  PublicationSchema,
  SkillSchema,
  LanguageSchema,
  InterestSchema,
  ReferenceSchema,
  ProjectSchema,
  CustomSectionSchema,
} from '@/core/types/resume'
import { MetadataSchema } from '@/core/types/metadata'
import { RETIRED_AVATARS } from '@/features/storage/storage'
import { defaultMetadata, ensureIds } from '@/data/defaults'
import { downscaleDataUrl } from '@/lib/image'
import { allSectionKeys, sectionHasContent } from '@/core/sections'

export class ImportError extends Error {}

export function toJsonResume(doc: ResumeDocument): JsonResumeExport {
  const { custom, ...rest } = doc.content
  // No `$schema` URL: the export stays fully self-contained (no external
  // references). `meta.version` still marks it as JSON Resume v1, and the file
  // re-imports cleanly here and in the wider JSON Resume ecosystem.
  return {
    ...rest,
    custom,
    meta: {
      version: 'v1.0.0',
      lastModified: new Date(doc.updatedAt).toISOString(),
      elevatecv: { ...doc.metadata, title: doc.title, jobDescription: doc.jobDescription },
    },
  }
}

export function exportDocumentJson(doc: ResumeDocument, filename?: string) {
  const json = JSON.stringify(toJsonResume(doc), null, 2)
  downloadBlob(new Blob([json], { type: 'application/json' }), filename || resumeFilename(doc.content.basics.name, doc.title, 'json'))
}

/** Keep only the array items that individually validate — drop the rest. */
function salvageArray<T>(schema: z.ZodTypeAny, arr: unknown): T[] {
  if (!Array.isArray(arr)) return []
  return arr.map((x) => schema.safeParse(x)).filter((r) => r.success).map((r) => (r as { data: T }).data)
}

/** Parse arbitrary JSON Resume / ElevateCV content WITHOUT ever throwing away the
 *  whole document on one bad value. */
function parseContentResilient(obj: Record<string, unknown>) {
  const input = {
    basics: obj.basics ?? {},
    work: obj.work ?? [],
    volunteer: obj.volunteer ?? [],
    education: obj.education ?? [],
    awards: obj.awards ?? [],
    certificates: obj.certificates ?? [],
    publications: obj.publications ?? [],
    skills: obj.skills ?? [],
    languages: obj.languages ?? [],
    interests: obj.interests ?? [],
    references: obj.references ?? [],
    projects: obj.projects ?? [],
    custom: obj.custom ?? [],
  }
  const whole = ResumeContentSchema.safeParse(input)
  if (whole.success) return whole.data
  // Fall back to per-section salvage so a single malformed item is dropped, not
  // the entire resume.
  return ResumeContentSchema.parse({
    basics: BasicsSchema.safeParse(obj.basics).success ? obj.basics : {},
    work: salvageArray(WorkSchema, obj.work),
    volunteer: salvageArray(VolunteerSchema, obj.volunteer),
    education: salvageArray(EducationSchema, obj.education),
    awards: salvageArray(AwardSchema, obj.awards),
    certificates: salvageArray(CertificateSchema, obj.certificates),
    publications: salvageArray(PublicationSchema, obj.publications),
    skills: salvageArray(SkillSchema, obj.skills),
    languages: salvageArray(LanguageSchema, obj.languages),
    interests: salvageArray(InterestSchema, obj.interests),
    references: salvageArray(ReferenceSchema, obj.references),
    projects: salvageArray(ProjectSchema, obj.projects),
    custom: salvageArray(CustomSectionSchema, obj.custom),
  })
}

/** Parse an arbitrary JSON Resume (or ElevateCV) object into a fresh document. */
export function convertSimplifiedSchema(obj: any): any {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj

  const headings: Record<string, string> = {}

  if (obj.headings && typeof obj.headings === 'object') {
    for (const [k, v] of Object.entries(obj.headings)) {
      if (typeof v === 'string' && v.trim()) {
        headings[k] = v.trim()
      }
    }
  }

  // If standard json resume is supplied, preserve headings and return
  if (!obj.heading && !obj.sections && !obj.styling) {
    if (Object.keys(headings).length > 0) {
      if (!obj.meta) obj.meta = {}
      if (!obj.meta.elevatecv) obj.meta.elevatecv = {}
      if (!obj.meta.elevatecv.layout) obj.meta.elevatecv.layout = {}
      obj.meta.elevatecv.layout.headings = {
        ...(obj.meta.elevatecv.layout.headings || {}),
        ...headings,
      }
    }
    return obj
  }

  const result: any = {
    basics: {},
    work: [],
    volunteer: [],
    education: [],
    awards: [],
    certificates: [],
    publications: [],
    skills: [],
    languages: [],
    interests: [],
    references: [],
    projects: [],
    custom: [],
    headings,
  }

  // 1. Map Heading
  if (obj.heading && typeof obj.heading === 'object') {
    const h = obj.heading
    result.basics.name = h.name || ''
    result.basics.email = h.email || ''
    result.basics.phone = h.phone || ''
    result.basics.url = h.url || ''
    result.basics.label = h.label || ''
    result.basics.summary = h.summary || ''
    
    if (h.location) {
      if (typeof h.location === 'string') {
        result.basics.location = { address: h.location, city: h.location }
      } else {
        result.basics.location = h.location
      }
    }
    if (Array.isArray(h.profiles)) {
      result.basics.profiles = h.profiles
    }
  }

  // 2. Map Sections
  if (Array.isArray(obj.sections)) {
    for (const sec of obj.sections) {
      if (!sec || typeof sec !== 'object') continue
      const title = (sec.title || sec.name || '').trim()
      const category = (sec.category || sec.type || '').toLowerCase().trim()
      const content = Array.isArray(sec.content) ? sec.content : (Array.isArray(sec.items) ? sec.items : [])

      const isWork = /\b(work|experience|employment|job|career|internship)\b/i.test(category)
      const isEducation = /\b(education|academic|academics|degree|school|university|college)\b/i.test(category) && !/\b(project|projects)\b/i.test(category)
      const isSkills = /\b(skills?|technolog\w*|competenc\w*|instruments?|tools)\b/i.test(category)
      const isProjects = /\b(projects?|dissertation|thesis|portfolio|capstone)\b/i.test(category)
      const isAwards = /\b(awards?|honors?|achievements?|accomplishments?)\b/i.test(category)
      const isCertificates = /\b(certificat\w*|licen[sc]e|workshops?|trainings?)\b/i.test(category)
      const isPublications = /\b(publications?|papers?|articles?)\b/i.test(category)
      const isVolunteer = /\b(volunteer\w*|community|social)\b/i.test(category)
      const isLanguages = /\b(languages?)\b/i.test(category)
      const isInterests = /\b(interests?|hobbies)\b/i.test(category)
      const isReferences = /\b(references?|referees?)\b/i.test(category)

      if (isWork) {
        if (title && !headings['work']) headings['work'] = title
        result.work.push(...content.map((it: any) => ({
          name: it.name || it.company || it.organization || '',
          position: it.position || it.role || it.title || '',
          location: it.location || '',
          startDate: it.startDate || '',
          endDate: it.endDate || '',
          summary: it.summary || it.details || '',
          highlights: Array.isArray(it.highlights) ? it.highlights : (Array.isArray(it.bullets) ? it.bullets : (it.description ? [it.description] : []))
        })))
      } else if (isEducation) {
        if (title && !headings['education']) headings['education'] = title
        result.education.push(...content.map((it: any) => ({
          institution: it.institution || it.name || it.school || it.university || it.college || '',
          area: it.area || it.major || it.field || '',
          studyType: it.studyType || it.degree || it.qualification || '',
          location: it.location || '',
          startDate: it.startDate || it.startYear || '',
          endDate: it.endDate || it.endYear || '',
          score: it.score || it.gpa || it.cgpa || it.percentage || '',
          summary: it.summary || it.details || '',
          courses: Array.isArray(it.courses) ? it.courses : (Array.isArray(it.coursework) ? it.coursework : [])
        })))
      } else if (isSkills) {
        // If result.skills already has items and this section has a distinct title (e.g. "Instruments"), create a custom section
        if (result.skills.length > 0 && title && title.toLowerCase() !== (headings['skills'] || 'skills').toLowerCase()) {
          const customId = uid('custom')
          headings[`custom-${customId}`] = title
          result.custom.push({
            id: customId,
            name: title,
            items: content.map((it: any) => {
              if (typeof it === 'string') return { id: uid(), name: it, highlights: [] }
              const kw = Array.isArray(it.keywords) ? it.keywords : (Array.isArray(it.list) ? it.list : (Array.isArray(it.skills) ? it.skills : (Array.isArray(it.items) ? it.items : [])))
              return {
                id: uid(),
                name: it.name || it.category || it.title || '',
                summary: kw.length > 0 ? kw.join(', ') : (it.summary || it.description || ''),
                highlights: kw
              }
            })
          })
        } else {
          if (title && !headings['skills']) headings['skills'] = title
          result.skills.push(...content.map((it: any) => {
            if (typeof it === 'string') {
              return { name: it, keywords: [] }
            }
            return {
              name: it.name || it.category || it.title || '',
              level: it.level || '',
              rating: typeof it.rating === 'number' ? it.rating : undefined,
              keywords: Array.isArray(it.keywords) ? it.keywords : (Array.isArray(it.list) ? it.list : (Array.isArray(it.skills) ? it.skills : (Array.isArray(it.items) ? it.items : [])))
            }
          }))
        }
      } else if (isProjects) {
        if (title && !headings['projects']) headings['projects'] = title
        result.projects.push(...content.map((it: any) => ({
          name: it.name || it.title || '',
          description: it.description || it.type || it.summary || '',
          startDate: it.startDate || '',
          endDate: it.endDate || '',
          highlights: Array.isArray(it.highlights) ? it.highlights : (Array.isArray(it.bullets) ? it.bullets : (Array.isArray(it.details) ? it.details : [])),
          keywords: Array.isArray(it.keywords) ? it.keywords : (Array.isArray(it.technologies) ? it.technologies : (Array.isArray(it.tools) ? it.tools : [])),
          url: it.url || it.link || it.github || ''
        })))
      } else if (isAwards) {
        if (title && !headings['awards']) headings['awards'] = title
        result.awards.push(...content.map((it: any) => ({
          title: it.title || it.name || '',
          date: it.date || it.year || '',
          awarder: it.awarder || it.organization || it.issuer || '',
          summary: it.summary || it.description || ''
        })))
      } else if (isCertificates) {
        if (title && !headings['certificates']) headings['certificates'] = title
        result.certificates.push(...content.map((it: any) => {
          if (typeof it === 'string') return { name: it, issuer: '', date: '', url: '' }
          let name = it.name || it.title || ''
          let issuer = it.issuer || it.organization || it.authority || ''
          if (!issuer && name.includes(' - ')) {
            const parts = name.split(' - ')
            name = parts[0].trim()
            issuer = parts.slice(1).join(' - ').trim()
          }
          return {
            name,
            issuer,
            date: it.date || it.year || '',
            url: it.url || it.link || ''
          }
        }))
      } else if (isPublications) {
        if (title && !headings['publications']) headings['publications'] = title
        result.publications.push(...content.map((it: any) => ({
          name: it.name || it.title || '',
          publisher: it.publisher || it.journal || it.conference || '',
          releaseDate: it.releaseDate || it.date || it.year || '',
          url: it.url || it.link || '',
          summary: it.summary || it.description || ''
        })))
      } else if (isVolunteer) {
        if (title && !headings['volunteer']) headings['volunteer'] = title
        result.volunteer.push(...content.map((it: any) => ({
          organization: it.organization || it.name || it.company || '',
          position: it.position || it.role || it.title || '',
          startDate: it.startDate || '',
          endDate: it.endDate || '',
          summary: it.summary || it.description || '',
          highlights: Array.isArray(it.highlights) ? it.highlights : (Array.isArray(it.bullets) ? it.bullets : []),
          url: it.url || it.link || ''
        })))
      } else if (isLanguages) {
        if (title && !headings['languages']) headings['languages'] = title
        result.languages.push(...content.map((it: any) => {
          if (typeof it === 'string') {
            return { language: it, fluency: '' }
          }
          return {
            language: it.language || it.name || '',
            fluency: it.fluency || it.level || '',
            rating: typeof it.rating === 'number' ? it.rating : undefined
          }
        }))
      } else if (isInterests) {
        if (title && !headings['interests']) headings['interests'] = title
        result.interests.push(...content.map((it: any) => {
          if (typeof it === 'string') {
            return { name: it, keywords: [] }
          }
          return {
            name: it.name || '',
            keywords: Array.isArray(it.keywords) ? it.keywords : []
          }
        }))
      } else if (isReferences) {
        if (title && !headings['references']) headings['references'] = title
        result.references.push(...content.map((it: any) => {
          if (typeof it === 'string') {
            return { name: it, reference: '' }
          }
          return {
            name: it.name || '',
            reference: it.reference || it.text || it.details || ''
          }
        }))
      } else {
        // Fallback to custom section
        const customId = uid('custom')
        const secName = title || sec.name || category || 'Custom Section'
        headings[`custom-${customId}`] = secName
        result.custom.push({
          id: customId,
          name: secName,
          items: content.map((it: any) => {
            if (typeof it === 'string') {
              return { id: uid(), name: it, highlights: [] }
            }
            const name = it.name || it.title || it.label || ''
            const summary = it.summary || it.description || it.text || it.details || ''
            const subtitle = it.subtitle || it.organization || it.company || [it.place, it.signature].filter(Boolean).join(' | ') || ''
            return {
              id: uid(),
              name: name || (summary ? (secName !== 'Custom Section' ? secName : 'Details') : ''),
              subtitle: subtitle,
              date: it.date || it.startDate || it.year || '',
              location: it.location || it.place || '',
              url: it.url || it.link || '',
              summary: summary,
              highlights: Array.isArray(it.highlights) ? it.highlights : (Array.isArray(it.bullets) ? it.bullets : [])
            }
          })
        })
      }
    }
  }

  // 3. Map Styling & Headings into Meta
  const stylingObj = (obj.styling && typeof obj.styling === 'object') ? obj.styling : {}
  result.meta = {
    version: 'v1.0.0',
    elevatecv: {
      template: stylingObj.template || 'modern',
      theme: stylingObj.theme || {},
      typography: stylingObj.typography || {},
      layout: {
        ...(stylingObj.layout || {}),
        headings: {
          ...((stylingObj.layout && stylingObj.layout.headings) || {}),
          ...headings,
        }
      }
    }
  }

  return result
}

export function fromJsonResume(raw: unknown): ResumeDocument {
  const converted = convertSimplifiedSchema(raw)
  const obj = (converted ?? {}) as Record<string, unknown>
  const content = parseContentResilient(obj)
  ensureIds(content)

  const meta = (obj.meta ?? {}) as Record<string, unknown>
  const rmRaw = meta.elevatecv as Record<string, unknown> | undefined
  // safeParse so one out-of-range visual setting can't reject the whole resume.
  const parsedMeta = rmRaw ? MetadataSchema.safeParse(rmRaw) : null
  const metadata = parsedMeta && parsedMeta.success ? parsedMeta.data : defaultMetadata()

  if (!metadata.layout.headings) {
    metadata.layout.headings = {}
  }

  // Preserve exact section headings from JSON
  if (converted && typeof converted === 'object' && (converted as any).headings) {
    metadata.layout.headings = {
      ...metadata.layout.headings,
      ...(converted as any).headings,
    }
  }
  if (raw && typeof raw === 'object' && (raw as any).headings) {
    metadata.layout.headings = {
      ...metadata.layout.headings,
      ...(raw as any).headings,
    }
  }

  // Ensure that only sections containing content are in the active layout,
  // unless the layout was explicitly defined in the imported metadata.
  const hasCustomLayout = rmRaw && typeof rmRaw === 'object' && (rmRaw as any).layout && (
    (Array.isArray((rmRaw as any).layout.main) && (rmRaw as any).layout.main.length > 0) ||
    (Array.isArray((rmRaw as any).layout.aside) && (rmRaw as any).layout.aside.length > 0)
  )
  if (!hasCustomLayout) {
    const populated = allSectionKeys(content).filter((k) => sectionHasContent(k, content))
    metadata.layout.main = populated
    metadata.layout.aside = []
  }

  const title =
    (rmRaw?.title as string) ||
    (content.basics.name ? `${content.basics.name}'s Resume` : 'Imported Resume')

  const now = Date.now()
  return {
    id: uid('res'),
    title,
    createdAt: now,
    updatedAt: now,
    jobDescription: (rmRaw?.jobDescription as string) ?? '',
    content,
    metadata,
  }
}

export async function importDocumentFromText(text: string): Promise<ResumeDocument> {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new ImportError('That input is not valid JSON.')
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    throw new ImportError('That input does not look like a resume.')
  }
  const doc = fromJsonResume(json)
  doc.content.basics.image = await sanitizeImportedImage(doc.content.basics.image)
  // Entry logos are attacker-controllable on import too — same funnel.
  for (const list of [doc.content.work, doc.content.education, doc.content.volunteer]) {
    for (const it of list as { logo?: string }[]) {
      if (it.logo) it.logo = await sanitizeImportedImage(it.logo)
    }
  }
  return doc
}

export async function importDocumentFromFile(file: File): Promise<ResumeDocument> {
  const text = await file.text()
  return importDocumentFromText(text)
}

/**
 * A photo from an imported file is only trusted if it's a locally-encoded
 * `data:image/...` URL. A remote `http(s)://` src would fire an external request
 * on every render (leaking IP/timing and breaking the offline/no-tracking
 * promise), so it's dropped. A genuine data-URL photo is downscaled before it
 * ever reaches IndexedDB.
 */
export async function sanitizeImportedImage(image?: string): Promise<string> {
  if (!image) return ''
  if (!/^data:image\//i.test(image)) return ''
  if (RETIRED_AVATARS.includes(image)) return '' // old placeholder avatars — never re-import
  return downscaleDataUrl(image, 512)
}
