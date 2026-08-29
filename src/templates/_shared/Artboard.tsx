/**
 * The shared rendering engine. Turns (document + template config) into the
 * resume DOM. All visual parameters become CSS variables on .rm-root so the
 * exact same tree renders on screen and in the printed PDF.
 */
import { useMemo, type CSSProperties, type ReactNode } from 'react'
import type { ResumeDocument } from '@/core/types/document'
import type { RenderMode, TemplateConfig } from '@/core/types/template'
import { fontStack, ensureFont } from '@/data/fonts'
import { MM_TO_PX, getLinksSettings } from '@/core/types/metadata'
import { resolveOrder, sectionLabel } from '@/core/sections'
import { safeHref } from '@/shared/utils'
import { SectionBody } from './sections'
import { ContactIcons, networkIcon, prettyUrl, cleanEmail } from './atoms'
import { formatLinkDisplay } from './linkUtils'
import { Ed, type EditFn, type MetaEditFn } from './Editable'
import { SectionGear } from './SectionGear'
import { HeaderGear } from './HeaderGear'
import { sectionIconFor } from '@/components/icons/sectionIcons'

/** Traditional templates render headings without icon chips. */
const NO_SECTION_ICONS = new Set(['classic', 'ivy', 'academic', 'elegant', 'minimal', 'executive', 'sienna'])

function SectionIcon({ sectionKey, iconStyle = 'filled' }: { sectionKey: string; iconStyle?: 'none' | 'outline' | 'filled' }) {
  if (iconStyle === 'none') return null
  const Icon = sectionIconFor(sectionKey)
  return (
    <span className={`rm-section-icon ${iconStyle === 'outline' ? 'rm-sec-icon-outline' : 'rm-sec-icon-filled'}`} aria-hidden>
      <Icon />
    </span>
  )
}

const PT_TO_PX = 96 / 72
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** CSS `list-style-type` values per bullet style (string markers need quoting). */
const BULLET_TYPE: Record<string, string> = {
  disc: 'disc',
  circle: 'circle',
  square: 'square',
  dash: '"–  "',
  arrow: '"›  "',
  check: '"✓  "',
  diamond: '"◆  "',
  none: 'none',
}

function useVars(doc: ResumeDocument, fitScale: number): CSSProperties {
  const { theme, typography: t, layout, page } = doc.metadata
  return useMemo(() => {
    const fs = t.fontSize * PT_TO_PX * fitScale
    const nameSize = fs * (1.55 + clamp(t.headingScale, 1, 2.6) * 0.62)
    return {
      '--rm-fs': `${fs.toFixed(2)}px`,
      '--rm-lh': String(t.lineHeight),
      '--rm-ls': `${t.letterSpacing}em`,
      '--rm-name-size': `${nameSize.toFixed(2)}px`,
      '--rm-section-title-size': `${(fs * 1.06).toFixed(2)}px`,
      '--rm-section-gap': `${(layout.sectionGap * PT_TO_PX * fitScale).toFixed(2)}px`,
      '--rm-item-gap': `${(layout.itemGap * PT_TO_PX * fitScale).toFixed(2)}px`,
      '--rm-pad': `${(page.margin * MM_TO_PX).toFixed(2)}px`,
      '--rm-text': theme.text,
      '--rm-muted': theme.muted,
      '--rm-primary': theme.primary,
      '--rm-bg': theme.background,
      '--rm-sidebar-bg': theme.sidebar,
      '--rm-sidebar-text': theme.sidebarText,
      '--rm-font-body': fontStack(t.fontFamily),
      '--rm-font-heading': fontStack(t.headingFamily || t.fontFamily),
      '--rm-font-name': fontStack(t.nameFamily || t.headingFamily || t.fontFamily),
      '--rm-aside-w': `${((layout.sidebarWidth ?? 0.5) * 100).toFixed(1)}%`,
      '--rm-photo-size': layout.photoSize === 's' ? '6em' : layout.photoSize === 'l' ? '9.6em' : '7.6em',
      '--rm-bullet-type': BULLET_TYPE[t.bulletStyle] ?? 'disc',
    } as CSSProperties
  }, [theme, t, layout, page, fitScale])
}

interface ContactEntry {
  icon: ReactNode
  text: string
  href?: string
}

function buildContacts(doc: ResumeDocument): ContactEntry[] {
  const b = doc.content.basics
  const order = doc.metadata.layout.contactOrder ?? []
  const linksSettings = getLinksSettings(doc.metadata)
  const { Mail, Phone, Globe, MapPin } = ContactIcons
  const loc = [b.location?.city, b.location?.region].filter(Boolean).join(', ')
  const email = cleanEmail(b.email)

  const map = new Map<string, ContactEntry>()

  if (email) map.set('email', { icon: <Mail />, text: email, href: linksSettings.pdfHyperlinks ? `mailto:${email}` : undefined })
  if (b.phone) map.set('phone', { icon: <Phone />, text: b.phone, href: linksSettings.pdfHyperlinks ? `tel:${b.phone.replace(/[^\d+]/g, '')}` : undefined })
  if (loc) map.set('location', { icon: <MapPin />, text: loc })
  if (b.url) {
    const text = formatLinkDisplay({
      url: b.url,
      display: linksSettings.display,
      longUrlBehavior: linksSettings.longUrlBehavior,
    })
    map.set('website', {
      icon: <Globe />,
      text,
      href: linksSettings.pdfHyperlinks ? safeHref(b.url) : undefined,
    })
  }

  for (let i = 0; i < (b.profiles ?? []).length; i++) {
    const p = b.profiles![i]
    const key = p.id || `p_${i}`
    const Icon = networkIcon(p.network)
    const handle = (p.username || '').replace(/^@+/, '')
    const defaultLabel = p.network ? (handle ? `${p.network} · ${handle}` : p.network) : handle
    const text = formatLinkDisplay({
      url: p.url,
      label: defaultLabel,
      display: linksSettings.display,
      longUrlBehavior: linksSettings.longUrlBehavior,
      network: p.network,
      username: p.username,
    })
    if (text) {
      map.set(key, {
        icon: <Icon />,
        text,
        href: linksSettings.pdfHyperlinks ? safeHref(p.url) : undefined,
      })
    }
  }

  const out: ContactEntry[] = []
  const seen = new Set<string>()

  for (const k of order) {
    if (map.has(k)) {
      out.push(map.get(k)!)
      seen.add(k)
    }
  }

  for (const [k, v] of map.entries()) {
    if (!seen.has(k)) {
      out.push(v)
    }
  }

  return out
}

function Contacts({
  entries,
  icons,
  arrangement = 'inline',
  iconStyle = 'tinted',
}: {
  entries: ContactEntry[]
  icons: boolean
  arrangement?: 'list' | 'inline' | 'grid-2'
  iconStyle?: string
}) {
  if (!entries.length) return null
  return (
    <div className={`rm-contacts rm-contacts-${arrangement} rm-icon-style-${iconStyle}`}>
      {entries.map((e, i) => (
        <span className="rm-contact" key={i}>
          {icons && e.icon ? <span className="rm-contact-icon">{e.icon}</span> : null}
          {e.href ? <a href={e.href}>{e.text}</a> : <span>{e.text}</span>}
        </span>
      ))}
    </div>
  )
}

/**
 * Edit-mode contacts: email / phone / location / website are editable right on
 * the canvas (empty ones show placeholders so they're discoverable). Profiles
 * (LinkedIn, GitHub…) stay as links — they're URL-backed, managed in the panel.
 */
function EditableContacts({
  doc,
  edit,
  icons,
  arrangement = 'inline',
  iconStyle = 'tinted',
}: {
  doc: ResumeDocument
  edit: EditFn
  icons: boolean
  arrangement?: 'list' | 'inline' | 'grid-2'
  iconStyle?: string
}) {
  const b = doc.content.basics
  const order = doc.metadata.layout.contactOrder ?? []
  const { Mail, Phone, Globe, MapPin } = ContactIcons
  const loc = [b.location?.city, b.location?.region].filter(Boolean).join(', ')

  const fieldMap = new Map<string, ReactNode>()

  fieldMap.set('email', (
    <span className="rm-contact" key="email">
      {icons ? <span className="rm-contact-icon"><Mail /></span> : null}
      <Ed edit={edit} value={cleanEmail(b.email)} apply={(c, v) => { c.basics.email = v.trim() }} placeholder="email@example.com" />
    </span>
  ))

  fieldMap.set('phone', (
    <span className="rm-contact" key="phone">
      {icons ? <span className="rm-contact-icon"><Phone /></span> : null}
      <Ed edit={edit} value={b.phone} apply={(c, v) => { c.basics.phone = v.trim() }} placeholder="+1 555 000 0000" />
    </span>
  ))

  fieldMap.set('location', (
    <span className="rm-contact" key="location">
      {icons ? <span className="rm-contact-icon"><MapPin /></span> : null}
      <Ed
        edit={edit}
        value={loc}
        apply={(c, v) => {
          const [city, ...rest] = v.split(',')
          c.basics.location = { ...c.basics.location, city: (city || '').trim(), region: rest.join(',').trim() }
        }}
        placeholder="City, Region"
      />
    </span>
  ))

  fieldMap.set('website', (
    <span className="rm-contact" key="website">
      {icons ? <span className="rm-contact-icon"><Globe /></span> : null}
      <Ed edit={edit} value={prettyUrl(b.url)} apply={(c, v) => { c.basics.url = v.trim() }} placeholder="yoursite.com" />
    </span>
  ))

  for (let i = 0; i < (b.profiles ?? []).length; i++) {
    const p = b.profiles![i]
    const key = p.id || `p_${i}`
    const Icon = networkIcon(p.network)
    const handle = (p.username || '').replace(/^@+/, '')
    const text = prettyUrl(p.url) || (p.network ? (handle ? `${p.network} · ${handle}` : p.network) : handle)
    fieldMap.set(key, (
      <span className="rm-contact" key={key}>
        {icons ? <span className="rm-contact-icon"><Icon /></span> : null}
        <span>{text || 'Detail'}</span>
      </span>
    ))
  }

  const out: ReactNode[] = []
  const seen = new Set<string>()

  for (const k of order) {
    if (fieldMap.has(k)) {
      out.push(fieldMap.get(k)!)
      seen.add(k)
    }
  }

  for (const [k, v] of fieldMap.entries()) {
    if (!seen.has(k)) {
      out.push(v)
    }
  }

  return <div className={`rm-contacts rm-contacts-${arrangement} rm-icon-style-${iconStyle}`}>{out}</div>
}

function Photo({ doc, editMeta }: { doc: ResumeDocument; editMeta?: MetaEditFn }) {
  const { showPhoto, photoShape } = doc.metadata.layout
  const img = doc.content.basics.image
  if (!showPhoto || !img) return null
  // Only ever render locally-encoded images. A remote http(s) src (e.g. from a
  // crafted import) would fire an external request on render — breaking the
  // zero-external-requests promise — so it's dropped here too.
  if (!/^(data:image\/|blob:)/i.test(img)) return null
  const photo = <img className={`rm-photo ${photoShape}`} src={img} alt={doc.content.basics.name} />
  if (!editMeta) return photo
  return (
    <span className="rm-visual-wrap">
      {photo}
      <button
        type="button"
        className="rm-visual-hide no-print"
        contentEditable={false}
        title="Hide photo (turn back on via the header's Style button)"
        aria-label="Hide photo"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() =>
          editMeta((m) => {
            m.layout.showPhoto = false
          })
        }
      >
        ×
      </button>
    </span>
  )
}

/** Initials badge (in a colored circle / square / diamond) — the "monogram" look. */
function Monogram({ doc, editMeta }: { doc: ResumeDocument; editMeta?: MetaEditFn }) {
  const { monogram, photoShape } = doc.metadata.layout
  if (!monogram) return null
  const initials =
    (doc.content.basics.name || '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'A'
  const mark = (
    <div className={`rm-monogram ${photoShape}`} aria-hidden>
      <span>{initials}</span>
    </div>
  )
  if (!editMeta) return mark
  return (
    <span className="rm-visual-wrap">
      {mark}
      <button
        type="button"
        className="rm-visual-hide no-print"
        contentEditable={false}
        title="Hide monogram (turn back on via the header's Style button)"
        aria-label="Hide monogram"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() =>
          editMeta((m) => {
            m.layout.monogram = false
          })
        }
      >
        ×
      </button>
    </span>
  )
}

/** Header visual: the user's PHOTO always wins; the monogram is the fallback
 *  identity mark when no photo is shown (so the two can never conflict). */
function HeaderVisual({ doc, editMeta }: { doc: ResumeDocument; editMeta?: MetaEditFn }) {
  const hasPhoto = doc.metadata.layout.showPhoto && !!doc.content.basics.image
  if (hasPhoto) return <Photo doc={doc} editMeta={editMeta} />
  return doc.metadata.layout.monogram ? <Monogram doc={doc} editMeta={editMeta} /> : null
}

function Header({ doc, config, edit, editMeta }: { doc: ResumeDocument; config: TemplateConfig; edit?: EditFn; editMeta?: MetaEditFn }) {
  const b = doc.content.basics
  const layout = doc.metadata.layout
  const icons = layout.icons
  const arrangement = layout.headerDetailsArrangement ?? 'inline'
  const iconStyle = layout.headerIconStyle ?? 'tinted'
  const nameStyle = layout.headerNameStyle ?? 'normal'
  const titleStyle = layout.headerTitleStyle ?? 'normal'
  const titlePosition = layout.headerTitlePosition ?? 'below'
  const headerAlign = layout.headerAlign ?? (config.header === 'centered' ? 'center' : 'left')

  const entries = buildContacts(doc)
  const name = b.name || 'Your Name'
  // The user's header-composition choice (Design panel) wins over the template's.
  const variant = layout.headerStyle ?? config.header
  // In two-column layouts the sidebar owns the photo/monogram, so the header omits it.
  const twoCol = layout.columns === 2
  const HeaderPhoto = twoCol ? null : <HeaderVisual doc={doc} editMeta={editMeta} />
  // On-canvas gear to recompose the header (edit mode only).
  const Gear = editMeta ? <HeaderGear doc={doc} editMeta={editMeta} /> : null
  const ContactsEl = edit ? (
    <EditableContacts doc={doc} edit={edit} icons={icons} arrangement={arrangement} iconStyle={iconStyle} />
  ) : (
    <Contacts entries={entries} icons={icons} arrangement={arrangement} iconStyle={iconStyle} />
  )

  const nameClass = `rm-name ${nameStyle === 'uppercase' ? 'rm-name-uppercase' : ''}`
  const headlineClass = `rm-headline ${titleStyle === 'italic' ? 'rm-headline-italic' : ''}`
  const inlineHeadlineClass = `rm-headline-inline ${titleStyle === 'italic' ? 'rm-headline-italic' : ''}`

  const nameEl = edit ? (
    <Ed edit={edit} as="h1" className={nameClass} value={b.name} apply={(c, v) => { c.basics.name = v }} placeholder="Your Name" />
  ) : (
    <h1 className={nameClass}>{name}</h1>
  )
  const headlineEl = edit ? (
    <Ed edit={edit} as="div" className={headlineClass} value={b.label ?? ''} apply={(c, v) => { c.basics.label = v }} placeholder="Headline — e.g. Senior Software Engineer" />
  ) : b.label ? (
    <div className={headlineClass}>{b.label}</div>
  ) : null

  const isInline = titlePosition === 'inline' || variant === 'compact'

  const NameBlock = isInline ? (
    <div className="rm-header-main">
      <h1 className={nameClass}>
        {edit ? <Ed edit={edit} value={b.name} apply={(c, v) => { c.basics.name = v }} placeholder="Your Name" /> : name}
        {b.label ? (
          <span className={inlineHeadlineClass}>
            {' — '}
            {edit ? <Ed edit={edit} value={b.label} apply={(c, v) => { c.basics.label = v }} placeholder="Title" /> : b.label}
          </span>
        ) : null}
      </h1>
    </div>
  ) : (
    <div className="rm-header-main">
      {nameEl}
      {headlineEl}
    </div>
  )

  const alignClass = headerAlign === 'center' ? 'rm-header-align-center' : 'rm-header-align-left'

  if (variant === 'centered' || headerAlign === 'center') {
    return (
      <header className={`rm-header rm-header-centered ${alignClass}`}>
        {Gear}
        <div className="rm-header-main">
          {HeaderPhoto}
          {isInline ? (
            <h1 className={nameClass}>
              {edit ? <Ed edit={edit} value={b.name} apply={(c, v) => { c.basics.name = v }} placeholder="Your Name" /> : name}
              {b.label ? (
                <span className={inlineHeadlineClass}>
                  {' — '}
                  {edit ? <Ed edit={edit} value={b.label} apply={(c, v) => { c.basics.label = v }} placeholder="Title" /> : b.label}
                </span>
              ) : null}
            </h1>
          ) : (
            <>
              {nameEl}
              {headlineEl}
            </>
          )}
          {ContactsEl}
        </div>
      </header>
    )
  }

  if (variant === 'banner') {
    return (
      <header className={`rm-header rm-header-banner ${alignClass}`}>
        {Gear}
        {NameBlock}
        {ContactsEl}
        {HeaderPhoto}
      </header>
    )
  }

  if (variant === 'split') {
    return (
      <header className={`rm-header rm-header-split ${alignClass}`}>
        {Gear}
        <div className="rm-header-lead">
          {HeaderPhoto}
          {NameBlock}
        </div>
        <div className="rm-header-aside">
          {ContactsEl}
        </div>
      </header>
    )
  }

  if (variant === 'compact') {
    return (
      <header className={`rm-header rm-header-compact ${alignClass}`}>
        {Gear}
        {HeaderPhoto}
        <div className="rm-header-main">
          <h1 className={nameClass}>
            {edit ? <Ed edit={edit} value={b.name} apply={(c, v) => { c.basics.name = v }} placeholder="Your Name" /> : name}
            {b.label ? (
              <span className={inlineHeadlineClass}>
                {' — '}
                {edit ? <Ed edit={edit} value={b.label} apply={(c, v) => { c.basics.label = v }} placeholder="Title" /> : b.label}
              </span>
            ) : null}
          </h1>
          {ContactsEl}
        </div>
      </header>
    )
  }

  // standard
  return (
    <header className={`rm-header rm-header-standard ${alignClass}`}>
      {Gear}
      <div className="rm-header-main">
        {isInline ? (
          <h1 className={nameClass}>
            {edit ? <Ed edit={edit} value={b.name} apply={(c, v) => { c.basics.name = v }} placeholder="Your Name" /> : name}
            {b.label ? (
              <span className={inlineHeadlineClass}>
                {' — '}
                {edit ? <Ed edit={edit} value={b.label} apply={(c, v) => { c.basics.label = v }} placeholder="Title" /> : b.label}
              </span>
            ) : null}
          </h1>
        ) : (
          <>
            {nameEl}
            {headlineEl}
          </>
        )}
        {ContactsEl}
      </div>
      {HeaderPhoto}
    </header>
  )
}

function Section({ sectionKey, doc, config, edit, editMeta }: { sectionKey: string; doc: ResumeDocument; config: TemplateConfig; edit?: EditFn; editMeta?: MetaEditFn }) {
  const iconStyle = doc.metadata.layout.sectionIconStyle ?? 'none'
  const showIcon = iconStyle !== 'none'
  // Per-section style overrides (user picks in the section gear) or global heading style
  const ss = doc.metadata.layout.sectionSettings?.[sectionKey]
  const headingStyle = ss?.headingStyle || doc.metadata.layout.sectionHeadingStyle
  const skillsStyle = ss?.skillsStyle || (sectionKey === 'skills' ? doc.metadata.layout.skillsStyle : undefined)
  const entryLayout = ss?.entryLayout || doc.metadata.layout.entryLayout
  const scoreStyle = ss?.scoreStyle || (sectionKey === 'education' ? doc.metadata.layout.scoreStyle : undefined)
  const cls = [
    'rm-section',
    headingStyle ? `sec-ov-${headingStyle}` : '',
    skillsStyle ? `skl-ov-${skillsStyle}` : '',
    entryLayout ? `lay-ov-${entryLayout}` : '',
    scoreStyle ? `score-ov-${scoreStyle}` : '',
  ]
    .filter(Boolean)
    .join(' ')
  // Per-section vars (bullet marker, logo/badge size) cascade from the section
  // element, so overrides scope themselves without any extra CSS.
  const BADGE_SIZE: Record<string, string> = { s: '1.3em', m: '1.65em', l: '2.3em' }
  const BADGE_RADIUS: Record<string, string> = { rounded: '0.28em', circle: '9999px', square: '0px' }
  const badgeSize = ss?.badgeSize || doc.metadata.layout.badgeSize
  const badgeShape = ss?.badgeShape || doc.metadata.layout.badgeShape
  const bulletStyle = ss?.bulletStyle
  const secStyle =
    bulletStyle || badgeSize || badgeShape
      ? ({
          ...(bulletStyle ? { '--rm-bullet-type': BULLET_TYPE[bulletStyle] } : {}),
          ...(badgeSize ? { '--rm-badge-size': BADGE_SIZE[badgeSize] } : {}),
          ...(badgeShape ? { '--rm-badge-radius': BADGE_RADIUS[badgeShape] } : {}),
        } as CSSProperties)
      : undefined
  return (
    <section className={cls} style={secStyle} data-section={sectionKey}>
      {editMeta ? <SectionGear sectionKey={sectionKey} doc={doc} editMeta={editMeta} /> : null}
      <h2 className="rm-section-title">
        {showIcon ? <SectionIcon sectionKey={sectionKey} iconStyle={iconStyle} /> : null}
        <span className="rm-section-title-text">{sectionLabel(sectionKey, doc)}</span>
      </h2>
      <div className="rm-section-body">
        <SectionBody sectionKey={sectionKey} doc={doc} config={config} edit={edit} />
      </div>
    </section>
  )
}

/**
 * Renders a single section (title + body) in the template's real visual style.
 * Used by the "Add a section" gallery so each card shows how that section will
 * actually look in the chosen template. Icons are forced inline here (the
 * hanging-icon gutter only exists inside a full page), so nothing clips.
 */
export function SectionPreview({ doc, config, sectionKey }: { doc: ResumeDocument; config: TemplateConfig; sectionKey: string }) {
  const vars = useVars(doc, 1)
  const t = doc.metadata.typography
  ensureFont(t.fontFamily)
  ensureFont(t.headingFamily)
  ensureFont(t.nameFamily)
  const hasIcons =
    doc.metadata.layout.sectionIconStyle !== undefined
      ? doc.metadata.layout.sectionIconStyle !== 'none'
      : config.sectionIcons ?? !NO_SECTION_ICONS.has(config.id)
  const cls = [
    'rm-root',
    'rm-section-preview',
    config.class,
    'rm-single',
    t.uppercaseHeadings ? 'rm-uppercase' : '',
    hasIcons ? 'rm-icons' : '',
    `sec-${config.section}`,
    `skl-${config.skills}`,
    'mode-preview',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div className={cls} style={vars} data-template={config.id}>
      <Section sectionKey={sectionKey} doc={doc} config={config} />
    </div>
  )
}

function PageBreakDivider() {
  return (
    <div
      className="rm-page-break-divider w-full my-6 py-1.5 flex items-center justify-center gap-3 border-y border-dashed border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 text-[11px] font-mono select-none no-print rounded-xs"
      data-page-break="true"
    >
      <span className="h-px flex-1 bg-amber-300/80 dark:bg-amber-800/80" />
      <span>✂ Manual Page Break</span>
      <span className="h-px flex-1 bg-amber-300/80 dark:bg-amber-800/80" />
    </div>
  )
}

export function Artboard({
  doc,
  config,
  mode = 'preview',
  edit,
  editMeta,
  fitScale = 1,
  onAddSection,
}: {
  doc: ResumeDocument
  config: TemplateConfig
  mode?: RenderMode
  edit?: EditFn
  editMeta?: MetaEditFn
  fitScale?: number
  onAddSection?: () => void
}) {
  const vars = useVars(doc, fitScale)
  const editing = !!edit
  const layoutCols = doc.metadata.layout.columns
  const isMixMode = layoutCols === 'mix' || layoutCols === 'MIX'
  const isTwoColRequested = !isMixMode && (layoutCols === 2 || layoutCols === 'TWO_COLUMN')

  let { main, aside } = useMemo(() => resolveOrder(doc, { includeEmpty: editing }), [doc, editing])

  // Partition main into aside if 2-column mode requested but aside is empty
  if (isTwoColRequested && aside.length === 0 && main.length > 1) {
    const half = Math.ceil(main.length / 2)
    aside = main.slice(half)
    main = main.slice(0, half)
  }

  const twoCol = isTwoColRequested && aside.length > 0
  const t = doc.metadata.typography

  const leftWidth = doc.metadata.layout.leftWidthPercent ?? Math.round((doc.metadata.layout.sidebarWidth || 0.5) * 100)
  const rightWidth = doc.metadata.layout.rightWidthPercent ?? (100 - leftWidth)

  ensureFont(t.fontFamily)
  ensureFont(t.headingFamily)
  ensureFont(t.nameFamily)

  const hasIcons =
    doc.metadata.layout.sectionIconStyle !== undefined
      ? doc.metadata.layout.sectionIconStyle !== 'none'
      : config.sectionIcons ?? !NO_SECTION_ICONS.has(config.id)

  const linksSettings = getLinksSettings(doc.metadata)

  const rootClass = [
    'rm-root',
    config.class,
    isMixMode ? 'rm-mix' : twoCol ? '' : 'rm-single',
    doc.metadata.typography.uppercaseHeadings ? 'rm-uppercase' : '',
    hasIcons ? 'rm-icons' : '',
    linksSettings.showIcons ? '' : 'rm-no-icons',
    `rm-links-${linksSettings.textStyle}`,
    `rm-links-text-${linksSettings.textStyle}`,
    `rm-links-icon-style-${linksSettings.iconStyle}`,
    `rm-links-icon-size-${linksSettings.iconSize}`,
    `rm-links-icon-spacing-${linksSettings.iconSpacing}`,
    `rm-links-long-url-${linksSettings.longUrlBehavior}`,
    `hdr-${config.header}`,
    `sec-${config.section}`,
    `skl-${config.skills}`,
    `mode-${mode}`,
    `side-${doc.metadata.layout.sidebar}`,
  ]
    .filter(Boolean)
    .join(' ')

  const mixBlocks = doc.metadata.layout.mixBlocks || []

  // Auto-generate effective mix blocks if mixBlocks is empty, and sync hidden/new active sections
  const effectiveMixBlocks = useMemo(() => {
    let baseBlocks: Array<{
      id: string
      type: 'HEADER' | 'SECTION' | 'PAGE_BREAK'
      targetColumn: 'FULL' | 'LEFT' | 'RIGHT'
    }> = []

    const activeKeys = new Set([...main, ...aside])

    if (mixBlocks.length > 0) {
      // 1. Map and preserve existing mixBlocks
      baseBlocks = mixBlocks.map((b) => ({
        id: b.id,
        type: b.type as 'HEADER' | 'SECTION' | 'PAGE_BREAK',
        targetColumn: (b.targetColumn || 'FULL') as 'FULL' | 'LEFT' | 'RIGHT',
      }))

      // 2. Filter out any SECTION blocks that are hidden or removed
      const hiddenSet = new Set(doc.metadata.layout.hidden || [])
      baseBlocks = baseBlocks.filter((b) => {
        if (b.type !== 'SECTION') return true
        return !hiddenSet.has(b.id)
      })
    } else {
      // Build default from active sections
      baseBlocks = [
        {
          id: 'header',
          type: 'HEADER',
          targetColumn: doc.metadata.layout.headerPosition === 'LEFT' ? 'LEFT' : doc.metadata.layout.headerPosition === 'RIGHT' ? 'RIGHT' : 'FULL',
        },
      ]

      main.forEach((key) => {
        baseBlocks.push({
          id: key,
          type: 'SECTION',
          targetColumn: key === 'summary' ? 'FULL' : 'LEFT',
        })
      })

      aside.forEach((key) => {
        baseBlocks.push({
          id: key,
          type: 'SECTION',
          targetColumn: 'RIGHT',
        })
      })
    }

    // 3. Append any active sections (from main or aside) that are missing from baseBlocks
    const existingSectionIds = new Set(baseBlocks.filter((b) => b.type === 'SECTION').map((b) => b.id))
    const isAsideLeft = doc.metadata.layout.sidebar === 'left'

    main.forEach((key) => {
      if (!existingSectionIds.has(key)) {
        baseBlocks.push({
          id: key,
          type: 'SECTION',
          targetColumn: isMixMode ? 'FULL' : (isAsideLeft ? 'RIGHT' : 'LEFT'),
        })
        existingSectionIds.add(key)
      }
    })

    aside.forEach((key) => {
      if (!existingSectionIds.has(key)) {
        baseBlocks.push({
          id: key,
          type: 'SECTION',
          targetColumn: isMixMode ? (isAsideLeft ? 'LEFT' : 'RIGHT') : (isAsideLeft ? 'LEFT' : 'RIGHT'),
        })
        existingSectionIds.add(key)
      }
    })

    return baseBlocks
  }, [mixBlocks, main, aside, doc.metadata.layout.headerPosition, doc.metadata.layout.sidebar, isMixMode])

  // MIX Mode Renderer
  if (isMixMode && effectiveMixBlocks.length > 0) {
    const rows: Array<{
      id: string
      type: 'FULL' | 'SPLIT' | 'PAGE_BREAK' | 'HEADER'
      fullBlock?: typeof effectiveMixBlocks[0]
      leftBlock?: typeof effectiveMixBlocks[0]
      rightBlock?: typeof effectiveMixBlocks[0]
    }> = []

    let i = 0
    while (i < effectiveMixBlocks.length) {
      const b = effectiveMixBlocks[i]
      if (b.type === 'PAGE_BREAK') {
        rows.push({
          id: `row-pb-${b.id}`,
          type: 'PAGE_BREAK',
          fullBlock: b,
        })
        i++
      } else if (b.type === 'HEADER' || b.id === 'header') {
        if (b.targetColumn === 'FULL') {
          rows.push({
            id: `row-hdr-${b.id}`,
            type: 'HEADER',
            fullBlock: b,
          })
          i++
        } else if (b.targetColumn === 'LEFT') {
          const leftBlock = b
          let rightBlock: typeof effectiveMixBlocks[0] | undefined = undefined
          if (
            i + 1 < effectiveMixBlocks.length &&
            effectiveMixBlocks[i + 1].targetColumn === 'RIGHT' &&
            effectiveMixBlocks[i + 1].type !== 'PAGE_BREAK'
          ) {
            rightBlock = effectiveMixBlocks[i + 1]
            i += 2
          } else {
            i += 1
          }
          rows.push({
            id: `row-split-${leftBlock.id}-${rightBlock?.id || 'empty'}`,
            type: 'SPLIT',
            leftBlock,
            rightBlock,
          })
        } else {
          const rightBlock = b
          rows.push({
            id: `row-split-empty-${rightBlock.id}`,
            type: 'SPLIT',
            leftBlock: undefined,
            rightBlock,
          })
          i++
        }
      } else if (b.targetColumn === 'FULL') {
        rows.push({
          id: `row-sec-${b.id}`,
          type: 'FULL',
          fullBlock: b,
        })
        i++
      } else if (b.targetColumn === 'LEFT') {
        const leftBlock = b
        let rightBlock: typeof effectiveMixBlocks[0] | undefined = undefined
        if (
          i + 1 < effectiveMixBlocks.length &&
          effectiveMixBlocks[i + 1].targetColumn === 'RIGHT' &&
          effectiveMixBlocks[i + 1].type !== 'PAGE_BREAK'
        ) {
          rightBlock = effectiveMixBlocks[i + 1]
          i += 2
        } else {
          i += 1
        }
        rows.push({
          id: `row-split-${leftBlock.id}-${rightBlock?.id || 'empty'}`,
          type: 'SPLIT',
          leftBlock,
          rightBlock,
        })
      } else {
        const rightBlock = b
        rows.push({
          id: `row-split-empty-${rightBlock.id}`,
          type: 'SPLIT',
          leftBlock: undefined,
          rightBlock,
        })
        i++
      }
    }

    return (
      <div className={rootClass} style={vars} data-template={config.id}>
        <div
          className="rm-body rm-mix-body"
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            gap: 'var(--rm-section-gap, 1rem)',
            padding: 'var(--rm-pad)',
          }}
        >
          {rows.map((row) => {
            if (row.type === 'PAGE_BREAK' && row.fullBlock) {
              return (
                <div key={row.id} style={{ breakBefore: 'page', pageBreakBefore: 'always', width: '100%' }}>
                  <PageBreakDivider />
                </div>
              )
            }

            if (row.type === 'HEADER' && row.fullBlock) {
              return (
                <div key={row.id} style={{ width: '100%' }}>
                  <Header doc={doc} config={config} edit={edit} editMeta={editMeta} />
                </div>
              )
            }

            if (row.type === 'FULL' && row.fullBlock) {
              return (
                <div key={row.id} style={{ width: '100%' }}>
                  <Section sectionKey={row.fullBlock.id} doc={doc} config={config} edit={edit} editMeta={editMeta} />
                </div>
              )
            }

            if (row.type === 'SPLIT') {
              return (
                <div
                  key={row.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `calc(${leftWidth}% - 0.75rem) calc(${rightWidth}% - 0.75rem)`,
                    columnGap: '1.5rem',
                    width: '100%',
                  }}
                >
                  <div>
                    {row.leftBlock && (
                      row.leftBlock.type === 'HEADER' ? (
                        <Header doc={doc} config={config} edit={edit} editMeta={editMeta} />
                      ) : (
                        <Section sectionKey={row.leftBlock.id} doc={doc} config={config} edit={edit} editMeta={editMeta} />
                      )
                    )}
                  </div>
                  <div>
                    {row.rightBlock && (
                      row.rightBlock.type === 'HEADER' ? (
                        <Header doc={doc} config={config} edit={edit} editMeta={editMeta} />
                      ) : (
                        <Section sectionKey={row.rightBlock.id} doc={doc} config={config} edit={edit} editMeta={editMeta} />
                      )
                    )}
                  </div>
                </div>
              )
            }

            return null
          })}

          {onAddSection ? (
            <div style={{ width: '100%' }}>
              <button type="button" className="rm-add-section no-print" onClick={onAddSection} title="Add a section">
                + Add section
              </button>
            </div>
          ) : null}
        </div>
      </div>
    )
  }

  // Traditional 1-Column or 2-Column Renderer
  const headerPos = doc.metadata.layout.headerPosition || 'TOP'
  const isAsideLeft = doc.metadata.layout.sidebar === 'left'
  const headerInAside = (headerPos === 'LEFT' && isAsideLeft) || (headerPos === 'RIGHT' && !isAsideLeft)
  const headerInMain = !twoCol || (headerPos === 'LEFT' && !isAsideLeft) || (headerPos === 'RIGHT' && isAsideLeft)
  const pageBreaksSet = new Set(doc.metadata.layout.pageBreaks || [])

  const AsideCol = twoCol ? (
    <aside className="rm-col-aside">
      {doc.metadata.layout.showPhoto && doc.content.basics.image ? (
        <Photo doc={doc} editMeta={editMeta} />
      ) : doc.metadata.layout.monogram ? (
        <Monogram doc={doc} editMeta={editMeta} />
      ) : null}
      {headerInAside && <Header doc={doc} config={config} edit={edit} editMeta={editMeta} />}
      {aside.map((key) => {
        const hasBreak = pageBreaksSet.has(key)
        return (
          <div key={key} style={hasBreak ? { breakBefore: 'page', pageBreakBefore: 'always' } : undefined}>
            {hasBreak && <PageBreakDivider />}
            <Section sectionKey={key} doc={doc} config={config} edit={edit} editMeta={editMeta} />
          </div>
        )
      })}
    </aside>
  ) : null

  return (
    <div className={rootClass} style={vars} data-template={config.id}>
      {twoCol && headerPos === 'TOP' && (
        <div style={{ padding: 'var(--rm-pad) var(--rm-pad) 0 var(--rm-pad)', marginBottom: 'calc(var(--rm-pad) * -1)' }}>
          <Header doc={doc} config={config} edit={edit} editMeta={editMeta} />
        </div>
      )}
      <div className={`rm-body ${twoCol ? '' : 'rm-single'}`}>
        {twoCol && isAsideLeft ? AsideCol : null}
        <main className="rm-col-main">
          {headerInMain && (
            <Header doc={doc} config={config} edit={edit} editMeta={editMeta} />
          )}
          {main.map((key) => {
            const hasBreak = pageBreaksSet.has(key)
            return (
              <div key={key} style={hasBreak ? { breakBefore: 'page', pageBreakBefore: 'always' } : undefined}>
                {hasBreak && <PageBreakDivider />}
                <Section sectionKey={key} doc={doc} config={config} edit={edit} editMeta={editMeta} />
              </div>
            )
          })}
          {onAddSection ? (
            <button type="button" className="rm-add-section no-print" onClick={onAddSection} title="Add a section">
              + Add section
            </button>
          ) : null}
        </main>
        {twoCol && !isAsideLeft ? AsideCol : null}
      </div>
    </div>
  )
}
