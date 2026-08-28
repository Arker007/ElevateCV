import { defaultMetadata } from '@/data/defaults'
import type { Metadata } from '@/core/types/metadata'
import type { TemplateDefaults } from '@/core/types/template'
import type { ResumeContent } from '@/core/types/document'
import { sectionHasContent } from '@/core/sections'

/**
 * Adapt section placement (main vs aside) when switching column configurations or templates.
 * Crucially, ONLY active sections (already in the user's layout or containing actual content)
 * are retained — never injecting empty/unpopulated default template sections into the user's editor.
 */
export function adaptSectionsToColumns(
  curMain: string[],
  curAside: string[],
  defaults: { columns: number | string; main: string[]; aside: string[] },
  content?: ResumeContent
): { main: string[]; aside: string[] } {
  const targetCols = defaults.columns === 2 || defaults.columns === 'TWO_COLUMN' ? 2 : 1
  const userActiveSet = new Set([...curMain, ...curAside])

  // A section is active if it was already in the user's layout or has real content
  const isSectionActive = (k: string) => {
    if (userActiveSet.has(k)) return true
    if (content && sectionHasContent(k, content)) return true
    return false
  }

  if (targetCols === 2) {
    // Two-column layout:
    // Aside: preferred template aside sections that are active, plus any existing user aside sections
    const defaultAside = defaults.aside.filter(isSectionActive)
    const existingAside = curAside.filter(isSectionActive)
    const aside = Array.from(new Set([...defaultAside, ...existingAside]))
    const asideSet = new Set(aside)

    // Main: preferred template main sections that are active, plus remaining user active sections
    const defaultMain = defaults.main.filter((k) => isSectionActive(k) && !asideSet.has(k))
    const existingMain = curMain.filter((k) => isSectionActive(k) && !asideSet.has(k))
    const remainingActive = [...curMain, ...curAside].filter((k) => isSectionActive(k) && !asideSet.has(k))

    const main = Array.from(new Set([...defaultMain, ...existingMain, ...remainingActive]))
    return { main, aside }
  } else {
    // Single-column layout:
    // Fold all active sections into main in preferred template order followed by any remaining
    const defaultMain = defaults.main.filter(isSectionActive)
    const remainingActive = [...curMain, ...curAside].filter(isSectionActive)
    const main = Array.from(new Set([...defaultMain, ...remainingActive]))
    return { main, aside: [] }
  }
}

/**
 * Produce new metadata when switching to a template. Adopts the template's look
 * (theme, typography, spacing, header/column model) while preserving the user's
 * content decisions (page format/margin, hidden sections, heading renames) and
 * intelligently re-routing sections between main/aside when the column count
 * changes — so picking a two-column template actually populates the sidebar, and
 * picking a single-column one folds the sidebar back into the main flow.
 */
export function applyTemplateToMetadata(
  cur: Metadata,
  defaults: TemplateDefaults,
  content?: ResumeContent
): Metadata {
  const targetCols = defaults.layout.columns
  const { main, aside } = adaptSectionsToColumns(
    cur.layout.main,
    cur.layout.aside,
    defaults.layout,
    content
  )

  const isWhiteBgColor = (color?: string) => {
    if (!color) return true
    const c = color.trim().toLowerCase()
    return (
      c === '#ffffff' ||
      c === '#fff' ||
      c === 'white' ||
      c === '#fafafa' ||
      c === '#f8fafc' ||
      c.startsWith('rgb(255, 255, 255)') ||
      c.startsWith('rgba(255, 255, 255')
    )
  }

  const mergedTheme = { ...cur.theme, ...defaults.theme }
  if (targetCols === 2 && isWhiteBgColor(cur.theme.background)) {
    mergedTheme.sidebar = cur.theme.background || '#ffffff'
    mergedTheme.sidebarText = cur.theme.text || '#0f172a'
  }

  return defaultMetadata({
    template: defaults.template,
    page: cur.page,
    theme: mergedTheme,
    // Adopt the template's typographic identity (fonts, sizes, spacing, case) but
    // keep the user's cross-cutting style choices so a switch never silently
    // resets them.
    typography: {
      ...cur.typography,
      ...defaults.typography,
      bulletStyle: cur.typography.bulletStyle,
      proficiency: cur.typography.proficiency,
    },
    layout: {
      ...cur.layout,
      columns: targetCols,
      sidebar: defaults.layout.sidebar,
      sidebarWidth: defaults.layout.sidebarWidth,
      icons: defaults.layout.icons,
      // Preserve the user's photo intent across template switches: keep it shown
      // if they enabled it, but let a photo-oriented template light it up by
      // default. Keep their chosen shape/size unless they had no photo before.
      showPhoto: cur.layout.showPhoto || defaults.layout.showPhoto,
      // Monogram is a template-identity choice (initials badge), so adopt it.
      monogram: defaults.layout.monogram,
      // A monogram defines its own badge shape; otherwise keep the user's photo shape.
      photoShape: defaults.layout.monogram ? defaults.layout.photoShape : cur.layout.showPhoto ? cur.layout.photoShape : defaults.layout.photoShape,
      photoSize: cur.layout.showPhoto ? cur.layout.photoSize : defaults.layout.photoSize,
      sectionGap: defaults.layout.sectionGap,
      itemGap: defaults.layout.itemGap,
      main,
      aside,
      // preserve user choices:
      hidden: cur.layout.hidden,
      headings: cur.layout.headings,
    },
  })
}

