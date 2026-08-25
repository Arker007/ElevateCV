/**
 * Section metadata shared by the rendering engine and the editor: the canonical
 * body-section list, default labels, content-presence checks, and the logic that
 * resolves the final ordered main/aside columns for a document.
 */
import type { ResumeContent, ResumeDocument } from '@/core/types/document'
import { htmlToText, uid } from '@/shared/utils'
import { getSectionDefinition, ALL_SECTION_DEFINITIONS } from './registry'

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyItem = Record<string, any>

/** Singular, lowercase label for "+ Add <label>" affordances. */
export const ADD_LABEL: Record<string, string> = {
  work: 'experience',
  education: 'education',
  projects: 'project',
  skills: 'skill group',
  languages: 'language',
  certificates: 'certificate',
  awards: 'award',
  publications: 'publication',
  volunteer: 'role',
  interests: 'interest',
  references: 'reference',
  courses: 'course',
  training: 'training program',
  memberships: 'membership',
  patents: 'patent',
  conferences: 'conference',
  speaking: 'talk',
  teaching: 'teaching role',
  research: 'research project',
}

/** A blank, fully-formed item for a given section (all fields present). */
export function newItem(sectionKey: string): AnyItem {
  const def = getSectionDefinition(sectionKey)
  return def.defaultEntry() as AnyItem
}

/** Append a blank item to the right content array for a section key (standard or custom). */
export function pushNewItem(content: ResumeContent, sectionKey: string): void {
  if (sectionKey === 'summary') return
  const item = newItem(sectionKey)
  if (sectionKey.startsWith('custom-')) {
    const id = sectionKey.slice('custom-'.length)
    content.custom.find((c) => c.id === id)?.items.push(item as any)
    return
  }
  const list = (content as any)[sectionKey]
  if (Array.isArray(list)) {
    list.push(item)
  } else {
    ;(content as any)[sectionKey] = [item]
  }
}

/** Remove an item by id from the right content array for a section key (standard or
 *  custom). Shared by the side panel's Trash2 delete and the canvas's hover trash
 *  button — one splice-by-id implementation, so both stay in sync. */
export function removeItem(content: ResumeContent, sectionKey: string, id: string): void {
  if (sectionKey.startsWith('custom-')) {
    const scId = sectionKey.slice('custom-'.length)
    const list = content.custom.find((c) => c.id === scId)?.items
    if (!list) return
    const idx = list.findIndex((x) => x.id === id)
    if (idx >= 0) list.splice(idx, 1)
    return
  }
  const list = (content as any)[sectionKey]
  if (!Array.isArray(list)) return
  const idx = list.findIndex((x: AnyItem) => x.id === id)
  if (idx >= 0) list.splice(idx, 1)
}

/* --------------------------------------------------------- reorder helpers
 * One implementation for every control surface (side panel, canvas arrows,
 * canvas drag), so an order mutation can never behave differently depending
 * on where the user triggered it. All three mutate in place — call them
 * inside a store recipe. */

type LayoutCols = { main: string[]; aside: string[] }

/** Move a section one step within its own column. Clamped no-op at the
 *  edges. A key in neither array (a content-bearing section resolveOrder
 *  appends implicitly) is adopted into `main` first, then moved. */
export function moveSection(layout: LayoutCols, key: string, dir: -1 | 1): void {
  let col: string[] | undefined
  if (layout.main.includes(key)) col = layout.main
  else if (layout.aside.includes(key)) col = layout.aside
  else {
    layout.main.push(key)
    col = layout.main
  }
  const from = col.indexOf(key)
  const to = from + dir
  if (to < 0 || to >= col.length) return
  col.splice(from, 1)
  col.splice(to, 0, key)
}

/** Place a section at an exact index in a column (same column = reorder,
 *  other column = membership change + insert). Index is clamped. */
export function moveSectionTo(layout: LayoutCols, key: string, col: 'main' | 'aside', index: number): void {
  layout.main = layout.main.filter((k) => k !== key)
  layout.aside = layout.aside.filter((k) => k !== key)
  const target = layout[col]
  target.splice(Math.max(0, Math.min(index, target.length)), 0, key)
}

/** Move an entry (by id) to an exact index within its section's items array
 *  (standard or `custom-<id>` sections). Clamped; unknown id/section no-op. */
export function moveEntry(content: ResumeContent, sectionKey: string, id: string, toIndex: number): void {
  let list: AnyItem[] | undefined
  if (sectionKey.startsWith('custom-')) {
    const scId = sectionKey.slice('custom-'.length)
    list = content.custom.find((c) => c.id === scId)?.items
  } else {
    const l = (content as any)[sectionKey]
    if (Array.isArray(l)) list = l
  }
  if (!list) return
  const from = list.findIndex((x) => x.id === id)
  if (from < 0) return
  const [item] = list.splice(from, 1)
  list.splice(Math.max(0, Math.min(toIndex, list.length)), 0, item)
}

/** Per-entry badge tri-state (inline-reorder spec): the item's own `badge`
 *  override wins; otherwise the section's opt-in showBadges setting rules. */
export function entryBadgeOn(item: { badge?: boolean }, opts?: { showBadges?: boolean }): boolean {
  return item.badge ?? opts?.showBadges === true
}

/** Header-rendered, not reorderable. */
export const HEADER_KEYS = ['profiles'] as const

/** Reorderable body sections, in their natural default order. */
export const BODY_SECTION_KEYS = [
  'summary',
  'work',
  'education',
  'projects',
  'skills',
  'languages',
  'certificates',
  'awards',
  'publications',
  'volunteer',
  'interests',
  'references',
  'courses',
  'training',
  'memberships',
  'patents',
  'conferences',
  'speaking',
  'teaching',
  'research',
] as const

export const DEFAULT_LABELS: Record<string, string> = {
  summary: 'Summary',
  work: 'Experience',
  education: 'Education',
  projects: 'Projects',
  skills: 'Skills',
  languages: 'Languages',
  certificates: 'Certifications',
  awards: 'Awards',
  publications: 'Publications',
  volunteer: 'Volunteering',
  interests: 'Interests',
  references: 'References',
  courses: 'Courses',
  training: 'Training & Workshops',
  memberships: 'Memberships',
  patents: 'Patents',
  conferences: 'Conferences & Events',
  speaking: 'Speaking Engagements',
  teaching: 'Teaching Experience',
  research: 'Research Experience',
}

/** Icon hint per section (lucide icon name resolved in the editor). */
export const SECTION_ICONS: Record<string, string> = {
  summary: 'AlignLeft',
  work: 'Briefcase',
  education: 'GraduationCap',
  projects: 'FolderGit2',
  skills: 'Wrench',
  languages: 'Languages',
  certificates: 'BadgeCheck',
  awards: 'Award',
  publications: 'BookOpen',
  volunteer: 'HeartHandshake',
  interests: 'Sparkles',
  references: 'Quote',
  courses: 'BookOpen',
  training: 'FileText',
  memberships: 'Building2',
  patents: 'BadgeCheck',
  conferences: 'Sparkles',
  speaking: 'Quote',
  teaching: 'GraduationCap',
  research: 'BookOpen',
}

const has = (s?: string) => !!s && htmlToText(s).length > 0

export function sectionLabel(key: string, doc: ResumeDocument): string {
  const override = doc.metadata.layout.headings?.[key]
  if (override) return override
  if (key.startsWith('custom-')) {
    const id = key.slice('custom-'.length)
    return doc.content.custom.find((c) => c.id === id)?.name || 'Custom'
  }
  return DEFAULT_LABELS[key] ?? key
}

export function customKey(id: string): string {
  return `custom-${id}`
}

export function allSectionKeys(content: ResumeContent): string[] {
  return [...BODY_SECTION_KEYS, ...content.custom.map((c) => customKey(c.id))]
}

const txt = (s?: string) => !!s && s.trim().length > 0
const anyTxt = (arr?: string[]) => !!arr && arr.some(txt)

/**
 * Does the section carry REAL text? An array of blank items (added, never
 * filled) does not count — otherwise an empty "References" heading leaks into
 * the printed PDF with nothing under it.
 */
export function sectionHasContent(key: string, content: ResumeContent): boolean {
  switch (key) {
    case 'summary':
      return has(content.basics.summary)
    case 'work':
      return content.work?.some((w) => txt(w.position) || txt(w.name) || has(w.summary) || anyTxt(w.highlights))
    case 'education':
      return content.education?.some((e) => txt(e.institution) || txt(e.area) || txt(e.studyType))
    case 'projects':
      return content.projects?.some((p) => txt(p.name) || has(p.description) || anyTxt(p.highlights))
    case 'skills':
      return content.skills?.some((s) => txt(s.name) || anyTxt(s.keywords) || typeof s.rating === 'number')
    case 'languages':
      return content.languages?.some((l) => txt(l.language))
    case 'certificates':
      return content.certificates?.some((c) => txt(c.name))
    case 'awards':
      return content.awards?.some((a) => txt(a.title))
    case 'publications':
      return content.publications?.some((p) => txt(p.name))
    case 'volunteer':
      return content.volunteer?.some((v) => txt(v.position) || txt(v.organization) || anyTxt(v.highlights))
    case 'interests':
      return content.interests?.some((i) => txt(i.name) || anyTxt(i.keywords))
    case 'references':
      return content.references?.some((r) => txt(r.name) || has(r.reference))
    case 'courses':
      return content.courses?.some((c) => txt(c.name) || txt(c.institution))
    case 'training':
      return content.training?.some((t) => txt(t.name) || txt(t.provider))
    case 'memberships':
      return content.memberships?.some((m) => txt(m.organization) || txt(m.role))
    case 'patents':
      return content.patents?.some((p) => txt(p.title) || txt(p.number))
    case 'conferences':
      return content.conferences?.some((c) => txt(c.name) || txt(c.role))
    case 'speaking':
      return content.speaking?.some((s) => txt(s.title) || txt(s.event))
    case 'teaching':
      return content.teaching?.some((t) => txt(t.subject) || txt(t.institution))
    case 'research':
      return content.research?.some((r) => txt(r.title) || txt(r.organization))
    default:
      if (key.startsWith('custom-')) {
        const id = key.slice('custom-'.length)
        const sec = content.custom.find((c) => c.id === id)
        return (
          !!sec && sec.items.some((it) => txt(it.name) || txt(it.subtitle) || has(it.summary) || anyTxt(it.highlights))
        )
      }
      return false
  }
}

/**
 * Compute the final ordered section keys for each column, honoring hidden flags
 * and content presence, and folding aside → main for single-column layouts.
 * Any content-bearing section missing from the configured order is appended so
 * data is never silently dropped.
 */
export function resolveOrder(
  doc: ResumeDocument,
  opts?: { includeEmpty?: boolean }
): { main: string[]; aside: string[] } {
  const { layout } = doc.metadata
  const { content } = doc
  const hidden = new Set(layout.hidden)
  const twoCol = layout.columns === 2

  // In edit mode (`includeEmpty`), keep every non-hidden section the user has
  // added so an empty section still renders on the canvas with its inline
  // "Add item" affordance. In print/thumb, only content-bearing sections show.
  const keep = (k: string) => !hidden.has(k) && (opts?.includeEmpty || sectionHasContent(k, content))

  let main = layout.main.filter(keep)
  let aside = twoCol ? layout.aside.filter(keep) : []

  if (!twoCol) {
    // Fold any sections in aside into main so they are fully visible and rendered in 1-column mode
    const asideFiltered = layout.aside.filter(keep)
    const mainSet = new Set(main)
    for (const k of asideFiltered) {
      if (!mainSet.has(k)) {
        main.push(k)
        mainSet.add(k)
      }
    }
  }

  const present = new Set([...main, ...aside, ...layout.hidden])
  for (const k of allSectionKeys(content)) {
    if (!present.has(k) && sectionHasContent(k, content)) main.push(k)
  }

  if (!twoCol) {
    aside = []
  }
  return { main, aside }
}
