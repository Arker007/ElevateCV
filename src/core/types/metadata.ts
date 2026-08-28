/**
 * ElevateCV metadata: everything visual & structural that is NOT resume content.
 * Stored under `meta.elevatecv` in an exported JSON Resume document.
 */
import { z } from 'zod'

/** Canonical section keys. Standard JSON Resume sections + ElevateCV customs. */
export const STANDARD_SECTIONS = [
  'profiles',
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
] as const

export type SectionKey = (typeof STANDARD_SECTIONS)[number] | string // custom-* ids allowed

export const PageFormatSchema = z.enum(['A4', 'Letter'])
export type PageFormat = z.infer<typeof PageFormatSchema>

/** One user-pinned page break ("Start on new page", 2026-08-17 spec): the
 *  break lands immediately BEFORE the named section, or before one entry of
 *  it when `itemId` (the content item's own stable `id`) is present. Pins
 *  whose target no longer exists resolve to nothing and are ignored. */
export const PageBreakPinSchema = z.object({
  section: z.string(),
  itemId: z.string().optional(),
})
export type PageBreakPin = z.infer<typeof PageBreakPinSchema>

export const PageNumbersSchema = z.enum([
  'always',
  'multi-page',
  'never',
  'none',
  'bottom-center',
  'bottom-right',
  'bottom-split',
])
export type PageNumbers = z.infer<typeof PageNumbersSchema>

export const PageSchema = z.object({
  format: PageFormatSchema.default('A4'),
  /** millimetres */
  margin: z.number().min(0).max(40).default(13),
  /** auto-shrink type/spacing to fit a single page when it's close */
  autoFit: z.boolean().default(true),
  /** user-pinned page breaks — only meaningful with autoFit off */
  breaks: z.array(PageBreakPinSchema).default([]),
  /** page number & footer layout */
  pageNumbers: PageNumbersSchema.optional().default('always'),
})

export const ThemeSchema = z.object({
  /** primary brand/accent color used for headings, rules, links */
  primary: z.string().default('#2563eb'),
  /** main body text color */
  text: z.string().default('#1a1a1a'),
  /** muted/secondary text (dates, locations) */
  muted: z.string().default('#5b6472'),
  /** page background */
  background: z.string().default('#ffffff'),
  /** sidebar background (two-column templates) */
  sidebar: z.string().default('#0f172a'),
  /** text color on the sidebar */
  sidebarText: z.string().default('#e2e8f0'),
})

export const TypographySchema = z.object({
  /** body font family name (must exist in the font registry) */
  fontFamily: z.string().default('Inter'),
  /** heading font family (defaults to body when empty) */
  headingFamily: z.string().default(''),
  /** decorative font for the name header (optional) */
  nameFamily: z.string().default(''),
  /** base body font size in pt */
  fontSize: z.number().min(7).max(16).default(9.6),
  /** unitless line-height multiplier */
  lineHeight: z.number().min(1).max(2.2).default(1.28),
  /** letter spacing in em */
  letterSpacing: z.number().min(-0.05).max(0.2).default(0),
  /** heading size scale relative to body */
  headingScale: z.number().min(1).max(2.4).default(1.5),
  /** uppercase section headings */
  uppercaseHeadings: z.boolean().default(true),
  /** bullet marker style for highlight lists */
  bulletStyle: z.enum(['disc', 'circle', 'square', 'dash', 'arrow', 'check', 'diamond', 'none']).default('disc'),
  /** how skill/language proficiency ratings render (dots/bars/stars meter, plain text, or hidden) */
  proficiency: z.enum(['dots', 'bars', 'stars', 'text', 'none']).default('dots'),
  /** global date format display pattern */
  dateFormat: z.enum(['MMM YYYY', 'MM/YYYY', 'YYYY', 'Month YYYY']).default('MMM YYYY'),
  /** hyperlink styling system */
  linkStyle: z.enum(['subtle', 'underline', 'colored', 'colored-underline', 'plain', 'accent', 'accent-underline']).default('subtle'),
})

export const SectionSettingsSchema = z.object({
  showBullets: z.boolean().optional(),
  showDates: z.boolean().optional(),
  showLocation: z.boolean().optional(),
  showSummary: z.boolean().optional(),
  showKeywords: z.boolean().optional(),
  /** per-section heading treatment (overrides the template's) */
  headingStyle: z
    .enum(['underline', 'rule-after', 'bar', 'boxed', 'lead-rule', 'badge', 'strike', 'plain'])
    .optional(),
  /** how the skills section displays its keywords (skills section only) */
  skillsStyle: z.enum(['chips', 'tags', 'inline', 'grid']).optional(),
  /** how the section's entries are laid out (overrides the template's flow) */
  entryLayout: z.enum(['timeline', 'cards', 'grid', 'divided']).optional(),
  /** how the education score (GPA) is placed: inline (default), pushed right, or a pill */
  scoreStyle: z.enum(['inline', 'right', 'pill']).optional(),
  /** show a monogram badge (company/institution initial) beside each entry */
  showBadges: z.boolean().optional(),
  /** per-section bullet marker (overrides the global typography choice) */
  bulletStyle: z.enum(['disc', 'circle', 'square', 'dash', 'arrow', 'check', 'diamond', 'none']).optional(),
  /** per-section proficiency meter for skills/languages (overrides typography.proficiency) */
  meterStyle: z.enum(['dots', 'bars', 'stars', 'text', 'none']).optional(),
  /** entry logo / letter-badge size */
  badgeSize: z.enum(['s', 'm', 'l']).optional(),
  /** entry logo / letter-badge shape */
  badgeShape: z.enum(['rounded', 'circle', 'square']).optional(),
})
export type SectionSettings = z.infer<typeof SectionSettingsSchema>

export const LayoutSchema = z.object({
  /** 1 = single column, 2 = main + sidebar, 'mix' = dynamic mixed full + split slots */
  columns: z.union([z.literal(1), z.literal(2), z.literal('mix'), z.literal('ONE_COLUMN'), z.literal('TWO_COLUMN'), z.literal('MIX')]).default('ONE_COLUMN'),
  /** header position ('TOP', 'LEFT', 'RIGHT') */
  headerPosition: z.enum(['TOP', 'LEFT', 'RIGHT', 'top', 'left', 'right']).default('TOP'),
  /** left column width percentage (20 to 80) */
  leftWidthPercent: z.number().min(20).max(80).default(50),
  /** right column width percentage (20 to 80) */
  rightWidthPercent: z.number().min(20).max(80).default(50),
  /** ordered list of layout blocks for MIX mode */
  mixBlocks: z
    .array(
      z.object({
        id: z.string(),
        type: z.enum(['SECTION', 'PAGE_BREAK', 'HEADER']),
        title: z.string().optional(),
        layoutSpan: z.union([z.literal(1), z.literal(2)]).default(1),
        targetColumn: z.enum(['LEFT', 'RIGHT', 'FULL']).default('FULL'),
      })
    )
    .default([]),
  /** section keys before which a page break is inserted */
  pageBreaks: z.array(z.string()).default([]),
  /** header composition override (unset = the template's own header) */
  headerStyle: z.enum(['standard', 'centered', 'split', 'banner', 'compact']).optional(),
  /** header text alignment ('left' or 'center') */
  headerAlign: z.enum(['left', 'center']).default('left').optional(),
  /** details arrangement ('list', 'inline', 'grid-2') */
  headerDetailsArrangement: z.enum(['list', 'inline', 'grid-2']).default('inline').optional(),
  /** header contact icon container style */
  headerIconStyle: z
    .enum([
      'plain',
      'tinted',
      'filled-circle',
      'filled-rounded',
      'filled-square',
      'outline-circle',
      'outline-rounded',
      'outline-square',
      'subtle',
      'accent',
      'muted',
      'monochrome',
      'brand',
    ])
    .default('tinted')
    .optional(),
  /** name casing style */
  headerNameStyle: z.enum(['normal', 'uppercase']).default('normal').optional(),
  /** professional title font style (normal or italic) */
  headerTitleStyle: z.enum(['normal', 'italic']).default('normal').optional(),
  /** professional title position (inline with name or on its own line below) */
  headerTitlePosition: z.enum(['inline', 'below']).default('below').optional(),
  /** which side the sidebar sits on (only used when columns === 2) */
  sidebar: z.enum(['left', 'right']).default('left'),
  /** sidebar width as a fraction of content width (0.1 - 0.9) */
  sidebarWidth: z.number().min(0.1).max(0.9).default(0.5),
  /** ordered list of section keys in the MAIN column */
  main: z.array(z.string()).default([]),
  /** ordered list of section keys in the SIDEBAR (columns === 2) */
  aside: z.array(z.string()).default([]),
  /** hidden section keys */
  hidden: z.array(z.string()).default([]),
  /** custom order of contact & personal details in header */
  contactOrder: z.array(z.string()).default([]),
  /** global section heading style */
  sectionHeadingStyle: z
    .enum(['accent-underline', 'boxed-outline', 'underline', 'double-rule', 'bar', 'plain', 'rule-after', 'wavy'])
    .default('accent-underline')
    .optional(),
  /** section heading icon style */
  sectionIconStyle: z.enum(['none', 'outline', 'filled']).default('none').optional(),
  /** global skills section display style */
  skillsStyle: z.enum(['chips', 'tags', 'inline', 'grid']).optional(),
  /** global entry flow layout */
  entryLayout: z.enum(['timeline', 'cards', 'grid', 'divided']).optional(),
  /** global education score / GPA placement */
  scoreStyle: z.enum(['inline', 'right', 'pill']).optional(),
  /** show entry monogram/logo badges across entries */
  showBadges: z.boolean().default(false).optional(),
  /** entry badge size */
  badgeSize: z.enum(['s', 'm', 'l']).default('m').optional(),
  /** entry badge shape */
  badgeShape: z.enum(['rounded', 'circle', 'square']).default('rounded').optional(),
  /** custom heading label overrides keyed by section key */
  headings: z.record(z.string()).default({}),
  /** per-section field/visibility + style overrides, keyed by section key */
  sectionSettings: z.record(SectionSettingsSchema).default({}),
  /** vertical rhythm between sections in pt */
  sectionGap: z.number().min(4).max(40).default(9),
  /** vertical gap between items within a section in pt */
  itemGap: z.number().min(2).max(24).default(5),
  /** show small icons next to contact details / section headers */
  icons: z.boolean().default(true),
  /** show the photo (if provided) */
  showPhoto: z.boolean().default(false),
  /** show a monogram (initials in a colored badge) instead of a photo */
  monogram: z.boolean().default(false),
  /** photo / monogram shape */
  photoShape: z.enum(['circle', 'rounded', 'square', 'diamond']).default('circle'),
  /** photo size */
  photoSize: z.enum(['s', 'm', 'l']).default('m'),
})

export const LinkTextStyleSchema = z.enum([
  'plain',
  'underline',
  'accent',
  'accent-underline',
  'subtle',
  'colored',
  'colored-underline',
])
export type LinkTextStyle = z.infer<typeof LinkTextStyleSchema>

export const LinkDisplaySchema = z.enum(['auto', 'full', 'domain-username', 'custom'])
export type LinkDisplay = z.infer<typeof LinkDisplaySchema>

export const LinkIconStyleSchema = z.enum([
  'subtle',
  'accent',
  'muted',
  'monochrome',
  'brand',
  'tinted',
])
export type LinkIconStyle = z.infer<typeof LinkIconStyleSchema>

export const LinkIconSizeSchema = z.enum(['small', 'medium', 'large'])
export type LinkIconSize = z.infer<typeof LinkIconSizeSchema>

export const LinkIconSpacingSchema = z.enum(['tight', 'normal', 'relaxed'])
export type LinkIconSpacing = z.infer<typeof LinkIconSpacingSchema>

export const LongUrlBehaviorSchema = z.enum(['auto', 'wrap', 'truncate', 'domain-only'])
export type LongUrlBehavior = z.infer<typeof LongUrlBehaviorSchema>

export const LinksSchema = z.object({
  textStyle: LinkTextStyleSchema.default('plain'),
  display: LinkDisplaySchema.default('auto'),
  showIcons: z.boolean().default(true),
  iconStyle: LinkIconStyleSchema.default('subtle'),
  iconSize: LinkIconSizeSchema.default('small'),
  iconSpacing: LinkIconSpacingSchema.default('normal'),
  pdfHyperlinks: z.boolean().default(true),
  longUrlBehavior: LongUrlBehaviorSchema.default('auto'),
})
export type LinksSettings = z.infer<typeof LinksSchema>

export const MetadataSchema = z.object({
  template: z.string().default('modern'),
  page: PageSchema.default({}),
  theme: ThemeSchema.default({}),
  typography: TypographySchema.default({}),
  layout: LayoutSchema.default({}),
  links: LinksSchema.default({}),
})

export type Page = z.infer<typeof PageSchema>
export type Theme = z.infer<typeof ThemeSchema>
export type Typography = z.infer<typeof TypographySchema>
export type Layout = z.infer<typeof LayoutSchema>
export type Metadata = z.infer<typeof MetadataSchema>

export function getLinksSettings(metadata?: Partial<Metadata>): LinksSettings {
  if (!metadata) return LinksSchema.parse({})
  const links = metadata.links ? LinksSchema.parse(metadata.links) : LinksSchema.parse({})

  let textStyle = links.textStyle
  if ((!metadata.links || !metadata.links.textStyle) && metadata.typography?.linkStyle) {
    const legacy = metadata.typography.linkStyle
    if (legacy === 'subtle') textStyle = 'plain'
    else if (legacy === 'colored') textStyle = 'accent'
    else if (legacy === 'colored-underline') textStyle = 'accent-underline'
    else textStyle = legacy as LinkTextStyle
  }

  let showIcons = links.showIcons
  if ((!metadata.links || metadata.links.showIcons === undefined) && metadata.layout?.icons !== undefined) {
    showIcons = metadata.layout.icons
  }

  let iconStyle = links.iconStyle
  if ((!metadata.links || !metadata.links.iconStyle) && metadata.layout?.headerIconStyle) {
    const legacy = metadata.layout.headerIconStyle
    if (legacy === 'tinted') iconStyle = 'subtle'
    else if (['subtle', 'accent', 'muted', 'monochrome', 'brand'].includes(legacy)) {
      iconStyle = legacy as LinkIconStyle
    }
  }

  return {
    ...links,
    textStyle,
    showIcons,
    iconStyle,
  }
}

/** Page pixel dimensions at 96dpi (CSS px). 1mm = 96/25.4 px. */
export const MM_TO_PX = 96 / 25.4
export const PAGE_DIMENSIONS: Record<PageFormat, { w: number; h: number }> = {
  // 210 x 297 mm
  A4: { w: 210 * MM_TO_PX, h: 297 * MM_TO_PX },
  // 8.5 x 11 in
  Letter: { w: 8.5 * 96, h: 11 * 96 },
}
