import { useState } from 'react'
import type { ResumeDocument } from '@/core/types/document'
import { getLinksSettings, LinksSchema, type Metadata } from '@/core/types/metadata'
import { useResumeStore } from '@/core/store/useResumeStore'
import { useAppStore } from '@/core/store/useAppStore'
import { cn } from '@/shared/utils'
import { Slider, Toggle, Segmented, ColorField } from '@/shared/ui'
import { Select } from 'antd'
import { FontSelect } from '../fields/FontSelect'
import { MixLayoutBuilder } from '../MixLayoutBuilder'
import { getTemplate } from '@/templates/registry'
import {
  RotateCcw,
  Link,
  Smile,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
  Mail,
  Phone,
  MapPin,
  Globe,
  FileText,
  LayoutGrid,
  User,
  ListFilter,
  Type,
  Palette,
} from 'lucide-react'

const BULLET_OPTIONS = [
  ['disc', '●'],
  ['circle', '○'],
  ['square', '▪'],
  ['dash', '–'],
  ['arrow', '›'],
  ['check', '✓'],
  ['diamond', '◆'],
  ['none', '∅'],
] as const

const PALETTES: { name: string; color: string }[] = [
  { name: 'Indigo', color: '#2563eb' },
  { name: 'Royal', color: '#1d4ed8' },
  { name: 'Charcoal', color: '#1f2937' },
  { name: 'Emerald', color: '#059669' },
  { name: 'Teal', color: '#0d9488' },
  { name: 'Cyan', color: '#0891b2' },
  { name: 'Violet', color: '#7c3aed' },
  { name: 'Rose', color: '#e11d48' },
  { name: 'Crimson', color: '#9f1239' },
  { name: 'Amber', color: '#b45309' },
  { name: 'Navy', color: '#1e3a5f' },
  { name: 'Slate', color: '#475569' },
]

type SubTab = 'document' | 'layout' | 'header' | 'entries' | 'typography' | 'colors'

interface TabDefinition {
  id: SubTab
  label: string
  icon: typeof FileText
  group: 'DOCUMENT & PAGE' | 'CONTENT & SECTIONS' | 'STYLING & THEME'
}

const SUB_TABS: TabDefinition[] = [
  { id: 'document', label: 'Document & Page', icon: FileText, group: 'DOCUMENT & PAGE' },
  { id: 'layout', label: 'Layout & Columns', icon: LayoutGrid, group: 'DOCUMENT & PAGE' },
  { id: 'header', label: 'Header & Photo', icon: User, group: 'CONTENT & SECTIONS' },
  { id: 'entries', label: 'Sections & Entries', icon: ListFilter, group: 'CONTENT & SECTIONS' },
  { id: 'typography', label: 'Typography & Spacing', icon: Type, group: 'STYLING & THEME' },
  { id: 'colors', label: 'Colors & Links', icon: Palette, group: 'STYLING & THEME' },
]

const DESIGN_GROUPS = [
  {
    title: 'DOCUMENT & PAGE',
    items: SUB_TABS.filter((t) => t.group === 'DOCUMENT & PAGE'),
  },
  {
    title: 'CONTENT & SECTIONS',
    items: SUB_TABS.filter((t) => t.group === 'CONTENT & SECTIONS'),
  },
  {
    title: 'STYLING & THEME',
    items: SUB_TABS.filter((t) => t.group === 'STYLING & THEME'),
  },
] as const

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

const SECTION_HEADING_STYLES = [
  {
    id: 'accent-underline',
    label: 'Accent Underline',
    render: (active: boolean) => (
      <div className="flex flex-col items-start justify-center gap-1.5 w-full px-2">
        <span className={cn('h-1.5 w-6 rounded-full transition-colors', active ? 'bg-primary' : 'bg-foreground/60')} />
        <span className={cn('h-[1.5px] w-full transition-colors', active ? 'bg-primary/80' : 'bg-border/90')} />
      </div>
    ),
  },
  {
    id: 'boxed-outline',
    label: 'Boxed Outline',
    render: (active: boolean) => (
      <div className="flex items-center justify-center w-full px-1">
        <div className={cn('flex items-center justify-center h-5 w-full rounded border px-1.5 transition-colors', active ? 'border-primary' : 'border-border/90')}>
          <span className={cn('h-1.5 w-5 rounded-full transition-colors', active ? 'bg-primary/80' : 'bg-foreground/50')} />
        </div>
      </div>
    ),
  },
  {
    id: 'underline',
    label: 'Underline',
    render: (active: boolean) => (
      <div className="flex flex-col items-center justify-center gap-1.5 w-full px-2">
        <span className={cn('h-1.5 w-6 rounded-full transition-colors', active ? 'bg-primary/80' : 'bg-foreground/50')} />
        <span className={cn('h-[1.5px] w-full transition-colors', active ? 'bg-primary/70' : 'bg-border/90')} />
      </div>
    ),
  },
  {
    id: 'double-rule',
    label: 'Double Rule',
    render: (active: boolean) => (
      <div className="flex flex-col items-center justify-center gap-1.5 w-full px-2">
        <span className={cn('h-[1.5px] w-full transition-colors', active ? 'bg-primary/70' : 'bg-border/90')} />
        <span className={cn('h-1.5 w-6 rounded-full transition-colors', active ? 'bg-primary/80' : 'bg-foreground/50')} />
        <span className={cn('h-[1.5px] w-full transition-colors', active ? 'bg-primary/70' : 'bg-border/90')} />
      </div>
    ),
  },
  {
    id: 'bar',
    label: 'Left Bar',
    render: (active: boolean) => (
      <div className="flex items-center justify-start gap-1.5 w-full px-2">
        <span className={cn('h-4 w-1 rounded-xs flex-none transition-colors', active ? 'bg-primary' : 'bg-foreground/60')} />
        <div className="flex flex-col gap-1 w-full">
          <span className={cn('h-1.5 w-5 rounded-full transition-colors', active ? 'bg-primary/80' : 'bg-foreground/50')} />
        </div>
      </div>
    ),
  },
  {
    id: 'plain',
    label: 'Plain',
    render: (active: boolean) => (
      <div className="flex items-center justify-start w-full px-3">
        <span className={cn('h-1.5 w-6 rounded-full transition-colors', active ? 'bg-primary/80' : 'bg-foreground/50')} />
      </div>
    ),
  },
  {
    id: 'rule-after',
    label: 'Rule After',
    render: (active: boolean) => (
      <div className="flex items-center justify-start gap-1.5 w-full px-2">
        <span className={cn('h-1.5 w-5 rounded-full flex-none transition-colors', active ? 'bg-primary/80' : 'bg-foreground/50')} />
        <span className={cn('h-[1.5px] flex-1 transition-colors', active ? 'bg-primary/70' : 'bg-border/90')} />
      </div>
    ),
  },
  {
    id: 'wavy',
    label: 'Wavy',
    render: (active: boolean) => (
      <div className="flex flex-col items-start justify-center gap-1 w-full px-2">
        <span className={cn('h-1.5 w-5 rounded-full transition-colors', active ? 'bg-primary/80' : 'bg-foreground/50')} />
        <svg className={cn('w-full h-1.5 transition-colors', active ? 'text-primary' : 'text-foreground/40')} viewBox="0 0 50 6" fill="none" preserveAspectRatio="none">
          <path d="M0 3 Q 3.125 0, 6.25 3 T 12.5 3 T 18.75 3 T 25 3 T 31.25 3 T 37.5 3 T 43.75 3 T 50 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>
    ),
  },
] as const

export function DesignPanel({ doc }: { doc: ResumeDocument }) {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('document')
  const [advancedHeaderOpen, setAdvancedHeaderOpen] = useState(false)
  const update = useResumeStore((s) => s.updateMetadata)
  const toast = useAppStore((s) => s.toast)
  const m = doc.metadata
  const linksSettings = getLinksSettings(m)
  const twoCol = m.layout.columns === 2

  const tpl = getTemplate(m.template)
  const tplDefs = tpl.defaults

  const activeTabObj = SUB_TABS.find((t) => t.id === activeSubTab)

  const basics = doc.content.basics
  const profiles = (basics.profiles ?? []).map((p, idx) => ({
    id: p.id || `p_${idx}`,
    label: p.network || p.username || 'Social Profile',
    icon: <Link className="w-3.5 h-3.5" />,
  }))
  const baseContactItems = [
    { id: 'email', label: 'Email', icon: <Mail className="w-3.5 h-3.5" /> },
    { id: 'phone', label: 'Phone', icon: <Phone className="w-3.5 h-3.5" /> },
    { id: 'location', label: 'Location', icon: <MapPin className="w-3.5 h-3.5" /> },
    { id: 'website', label: 'Website', icon: <Globe className="w-3.5 h-3.5" /> },
    ...profiles,
  ]
  const allContactKeys = baseContactItems.map((c) => c.id)
  const savedContactOrder = m.layout.contactOrder ?? []
  const sortedContactKeys = [
    ...savedContactOrder.filter((k) => allContactKeys.includes(k)),
    ...allContactKeys.filter((k) => !savedContactOrder.includes(k)),
  ]
  const sortedContactItems = sortedContactKeys
    .map((k) => baseContactItems.find((item) => item.id === k))
    .filter(Boolean) as typeof baseContactItems

  const moveContact = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= sortedContactKeys.length) return
    const newKeys = [...sortedContactKeys]
    const [moved] = newKeys.splice(index, 1)
    newKeys.splice(targetIndex, 0, moved)
    update((md) => {
      md.layout.contactOrder = newKeys
    })
  }

  const resetCurrentTab = () => {
    update((md) => {
      switch (activeSubTab) {
        case 'document':
          md.page.format = 'A4'
          md.page.margin = 16
          md.page.autoFit = false
          md.page.pageNumbers = 'always'
          break
        case 'layout': {
          md.layout.columns = tplDefs.layout.columns
          md.layout.sidebar = tplDefs.layout.sidebar
          md.layout.sidebarWidth = tplDefs.layout.sidebarWidth
          md.layout.headerStyle = tplDefs.layout.columns === 1 ? 'standard' : (tplDefs.layout.headerStyle ?? 'standard')
          md.layout.main = [...tplDefs.layout.main]
          md.layout.aside = [...tplDefs.layout.aside]
          if (tplDefs.layout.columns === 2 && isWhiteBgColor(md.theme.background)) {
            md.theme.sidebar = md.theme.background || '#ffffff'
            md.theme.sidebarText = md.theme.text || '#0f172a'
          }
          break
        }
        case 'header':
          md.layout.headerStyle = tplDefs.layout.headerStyle ?? 'standard'
          md.layout.headerAlign = 'left'
          md.layout.headerDetailsArrangement = 'inline'
          md.layout.headerIconStyle = 'tinted'
          md.layout.headerNameStyle = 'normal'
          md.layout.headerTitleStyle = 'normal'
          md.layout.headerTitlePosition = 'below'
          md.layout.icons = tplDefs.layout.icons ?? true
          md.layout.contactOrder = []
          md.layout.showPhoto = tplDefs.layout.showPhoto ?? false
          md.layout.photoShape = tplDefs.layout.photoShape ?? 'rounded'
          md.layout.photoSize = tplDefs.layout.photoSize ?? 'm'
          break
        case 'entries':
          md.typography.bulletStyle = tplDefs.typography.bulletStyle ?? 'disc'
          md.typography.dateFormat = 'MMM YYYY'
          md.typography.proficiency = tplDefs.typography.proficiency ?? 'dots'
          md.layout.skillsStyle = undefined
          md.layout.entryLayout = undefined
          md.layout.scoreStyle = undefined
          md.layout.showBadges = false
          md.layout.badgeSize = 'm'
          md.layout.badgeShape = 'rounded'
          md.layout.sectionHeadingStyle = 'accent-underline'
          md.typography.uppercaseHeadings = true
          md.layout.sectionIconStyle = 'none'
          break
        case 'typography':
          md.typography.fontFamily = tplDefs.typography.fontFamily
          md.typography.headingFamily = tplDefs.typography.headingFamily
          md.typography.nameFamily = tplDefs.typography.nameFamily
          md.typography.fontSize = tplDefs.typography.fontSize
          md.typography.headingScale = tplDefs.typography.headingScale
          md.typography.lineHeight = tplDefs.typography.lineHeight
          md.layout.sectionGap = tplDefs.layout.sectionGap
          md.layout.itemGap = tplDefs.layout.itemGap
          md.typography.letterSpacing = tplDefs.typography.letterSpacing
          break
        case 'colors':
          md.theme.primary = tplDefs.theme.primary
          md.theme.text = tplDefs.theme.text
          md.theme.muted = tplDefs.theme.muted
          md.theme.background = tplDefs.theme.background ?? '#ffffff'
          md.theme.sidebar = tplDefs.theme.sidebar ?? '#ffffff'
          md.theme.sidebarText = tplDefs.theme.sidebarText ?? '#0f172a'
          md.links = LinksSchema.parse({})
          md.typography.linkStyle = 'plain' as any
          break
      }
    })
    toast(`Reset ${activeTabObj?.label} to ${tpl.name} template defaults`, 'info')
  }

  const resetAllDesign = () => {
    update((md) => {
      md.theme = { ...tplDefs.theme }
      md.typography = { ...tplDefs.typography }
      md.links = LinksSchema.parse({})
      md.layout.columns = tplDefs.layout.columns
      md.layout.sidebar = tplDefs.layout.sidebar
      md.layout.sidebarWidth = tplDefs.layout.sidebarWidth
      md.layout.headerStyle = tplDefs.layout.headerStyle
      md.layout.headerAlign = 'left'
      md.layout.headerDetailsArrangement = 'inline'
      md.layout.headerIconStyle = 'tinted'
      md.layout.headerNameStyle = 'normal'
      md.layout.headerTitleStyle = 'normal'
      md.layout.headerTitlePosition = 'below'
      md.layout.icons = tplDefs.layout.icons
      md.layout.sectionHeadingStyle = 'accent-underline'
      md.layout.sectionIconStyle = 'none'
      md.layout.skillsStyle = undefined
      md.layout.entryLayout = undefined
      md.layout.scoreStyle = undefined
      md.layout.showBadges = false
      md.layout.badgeSize = 'm'
      md.layout.badgeShape = 'rounded'
      md.layout.contactOrder = []
      md.layout.showPhoto = tplDefs.layout.showPhoto
      md.layout.photoShape = tplDefs.layout.photoShape
      md.layout.photoSize = tplDefs.layout.photoSize
      md.layout.sectionGap = tplDefs.layout.sectionGap
      md.layout.itemGap = tplDefs.layout.itemGap
      md.layout.main = [...tplDefs.layout.main]
      md.layout.aside = [...tplDefs.layout.aside]
      md.page.margin = 16
      md.page.autoFit = false
      md.page.pageNumbers = 'always'
      if (tplDefs.layout.columns === 2 && isWhiteBgColor(md.theme.background)) {
        md.theme.sidebar = md.theme.background || '#ffffff'
        md.theme.sidebarText = md.theme.text || '#0f172a'
      }
    })
    toast(`Reset all design settings to ${tpl.name} template defaults`, 'success')
  }

  return (
    <div className="flex h-full min-h-[520px] w-full gap-3.5">
      {/* Sub Sidebar */}
      <div className="w-48 shrink-0 border-r border-border/60 pr-3 flex flex-col justify-between select-none py-1">
        <div className="flex flex-col gap-3">
          {DESIGN_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-0.5">
              <span className="text-[10px] font-bold tracking-wider text-muted-foreground/60 px-2.5 mb-1 uppercase">
                {group.title}
              </span>
              {group.items.map((tab) => {
                const active = activeSubTab === tab.id
                const TabIcon = tab.icon
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveSubTab(tab.id)}
                    className={cn(
                      'relative flex items-center gap-2 px-2.5 py-1.5 text-[12.5px] font-medium transition-all text-left rounded-md w-full select-none outline-none cursor-pointer',
                      active
                        ? 'text-primary font-semibold bg-primary/10'
                        : 'text-muted-foreground/90 hover:text-foreground hover:bg-muted/40'
                    )}
                  >
                    {active && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-1 rounded-r-full bg-primary" />
                    )}
                    <TabIcon className={cn('w-3.5 h-3.5 shrink-0', active ? 'text-primary' : 'text-muted-foreground/70')} />
                    <span className="truncate">{tab.label}</span>
                  </button>
                )
              })}
              <div className="border-b border-border/40 my-1 px-2" />
            </div>
          ))}
        </div>

        {/* Global Reset Button */}
        <div className="pt-3 border-t border-border/70 mt-3">
          <button
            type="button"
            onClick={resetAllDesign}
            className="flex items-center justify-center gap-1.5 w-full py-1.5 px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/80 rounded-md border border-border/70 transition-colors text-center shadow-xs group cursor-pointer"
            title={`Reset all design settings to ${tpl.name} template defaults`}
          >
            <RotateCcw className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-colors" />
            <span>Reset All</span>
          </button>
        </div>
      </div>

      {/* Main Content Area for Sub-tab */}
      <div className="flex-1 min-w-0 overflow-y-auto pl-2 pr-1 space-y-5 pb-6">
        <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2.5">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">{activeTabObj?.label}</h2>
            <p className="text-[11px] text-muted-foreground">
              Template: <span className="font-semibold text-foreground">{tpl.name}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={resetCurrentTab}
            className="text-xs text-muted-foreground hover:text-foreground hover:bg-muted/80 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border/80 transition-colors cursor-pointer"
            title={`Reset ${activeTabObj?.label} to ${tpl.name} template defaults`}
          >
            <RotateCcw className="w-3.5 h-3.5 text-primary" />
            <span>Reset to default</span>
          </button>
        </div>

        {/* 1. DOCUMENT & PAGE */}
        {activeSubTab === 'document' && (
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-muted-foreground">Page format</label>
                {m.page.format !== 'A4' && (
                  <button
                    type="button"
                    onClick={() => update((md) => { md.page.format = 'A4' })}
                    title="Reset to default (A4)"
                    className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
              <Segmented
                value={m.page.format}
                options={[
                  { value: 'A4', label: 'A4' },
                  { value: 'Letter', label: 'US Letter' },
                ]}
                onChange={(v) => update((md) => { md.page.format = v })}
              />
            </div>

            <Slider
              label="Page margins"
              value={m.page.margin}
              defaultValue={16}
              min={6}
              max={30}
              step={1}
              unit="mm"
              onChange={(v) => update((md) => { md.page.margin = v })}
            />

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-muted-foreground">Page numbering</label>
                {m.page.pageNumbers && m.page.pageNumbers !== 'always' && (
                  <button
                    type="button"
                    onClick={() => update((md) => { md.page.pageNumbers = 'always' })}
                    title="Reset to default (Always)"
                    className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
              <Segmented
                value={m.page.pageNumbers ?? 'always'}
                options={[
                  { value: 'always', label: 'Always' },
                  { value: 'multi-page', label: 'Multi-page only' },
                  { value: 'never', label: 'Off' },
                ]}
                onChange={(v) => update((md) => { md.page.pageNumbers = v as typeof md.page.pageNumbers })}
              />
            </div>

            <div className="pt-2 border-t border-border/60 space-y-1">
              <Toggle
                label="Fit to one page"
                checked={m.page.autoFit}
                defaultValue={false}
                onChange={(v) => update((md) => { md.page.autoFit = v })}
              />
              <p className="text-[11px] text-muted-foreground">
                Automatically adjusts typography scale and spacing to fit content neatly on a single page.
              </p>
            </div>
          </div>
        )}

        {/* 2. LAYOUT & COLUMNS */}
        {activeSubTab === 'layout' && (
          <MixLayoutBuilder doc={doc} />
        )}

        {/* 3. HEADER & PHOTO */}
        {activeSubTab === 'header' && (
          <div className="space-y-6">
            {/* Alignment */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-foreground">Header Alignment</label>
                {m.layout.headerAlign && m.layout.headerAlign !== 'left' && (
                  <button
                    type="button"
                    onClick={() => update((md) => { md.layout.headerAlign = 'left' })}
                    title="Reset text alignment to left"
                    className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => update((md) => { md.layout.headerAlign = 'left' })}
                  className={cn(
                    'flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition cursor-pointer',
                    (m.layout.headerAlign ?? 'left') === 'left'
                      ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary/40'
                      : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                  )}
                >
                  <div className="flex flex-col items-start justify-center gap-1.5 h-8 w-full px-4">
                    <span className="w-12 h-1.5 rounded-full bg-current opacity-90" />
                    <span className="w-7 h-1.5 rounded-full bg-current opacity-50" />
                  </div>
                  <span className="text-xs font-medium">Left</span>
                </button>

                <button
                  type="button"
                  onClick={() => update((md) => { md.layout.headerAlign = 'center' })}
                  className={cn(
                    'flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition cursor-pointer',
                    m.layout.headerAlign === 'center'
                      ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary/40'
                      : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                  )}
                >
                  <div className="flex flex-col items-center justify-center gap-1.5 h-8 w-full px-4">
                    <span className="w-12 h-1.5 rounded-full bg-current opacity-90" />
                    <span className="w-7 h-1.5 rounded-full bg-current opacity-50" />
                  </div>
                  <span className="text-xs font-medium">Center</span>
                </button>
              </div>
            </div>

            {/* Details Arrangement */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-foreground">Contact Arrangement</label>
                {((m.layout.headerDetailsArrangement && m.layout.headerDetailsArrangement !== 'inline') || m.layout.icons === false) && (
                  <button
                    type="button"
                    onClick={() => update((md) => {
                      md.layout.headerDetailsArrangement = 'inline'
                      md.layout.icons = true
                    })}
                    title="Reset contact arrangement"
                    className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
              
              <div className="grid grid-cols-3 gap-2 mb-2.5">
                <button
                  type="button"
                  title="Vertical list"
                  onClick={() => update((md) => { md.layout.headerDetailsArrangement = 'list' })}
                  className={cn(
                    'flex flex-col items-center justify-center h-12 rounded-xl border transition cursor-pointer p-2',
                    m.layout.headerDetailsArrangement === 'list'
                      ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary/40'
                      : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                  )}
                >
                  <div className="flex flex-col justify-center gap-1.5 w-full px-2">
                    <span className="w-full h-1 rounded-full bg-current opacity-80" />
                    <span className="w-full h-1 rounded-full bg-current opacity-80" />
                    <span className="w-full h-1 rounded-full bg-current opacity-80" />
                  </div>
                </button>

                <button
                  type="button"
                  title="Inline wrapping"
                  onClick={() => update((md) => { md.layout.headerDetailsArrangement = 'inline' })}
                  className={cn(
                    'flex flex-col items-center justify-center h-12 rounded-xl border transition cursor-pointer p-2',
                    (!m.layout.headerDetailsArrangement || m.layout.headerDetailsArrangement === 'inline')
                      ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary/40'
                      : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                  )}
                >
                  <div className="flex flex-col justify-center gap-1.5 w-full px-1">
                    <div className="flex gap-1 w-full">
                      <span className="flex-1 h-1 rounded-full bg-current opacity-80" />
                      <span className="flex-1 h-1 rounded-full bg-current opacity-80" />
                    </div>
                    <div className="flex gap-1 w-full">
                      <span className="w-3/5 h-1 rounded-full bg-current opacity-80" />
                      <span className="w-2/5 h-1 rounded-full bg-current opacity-80" />
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  title="2-column grid"
                  onClick={() => update((md) => { md.layout.headerDetailsArrangement = 'grid-2' })}
                  className={cn(
                    'flex flex-col items-center justify-center h-12 rounded-xl border transition cursor-pointer p-2',
                    m.layout.headerDetailsArrangement === 'grid-2'
                      ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary/40'
                      : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                  )}
                >
                  <div className="grid grid-cols-2 gap-1.5 w-full px-1">
                    <div className="flex flex-col gap-1">
                      <span className="w-full h-1 rounded-full bg-current opacity-80" />
                      <span className="w-full h-1 rounded-full bg-current opacity-80" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="w-full h-1 rounded-full bg-current opacity-80" />
                      <span className="w-full h-1 rounded-full bg-current opacity-80" />
                    </div>
                  </div>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => update((md) => { md.layout.icons = true })}
                  className={cn(
                    'flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-medium transition cursor-pointer',
                    m.layout.icons !== false
                      ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30 font-semibold'
                      : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                  )}
                >
                  <Smile className="w-4 h-4" />
                  <span>Show Icons</span>
                </button>
                <button
                  type="button"
                  onClick={() => update((md) => { md.layout.icons = false })}
                  className={cn(
                    'flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-medium transition cursor-pointer',
                    m.layout.icons === false
                      ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30 font-semibold'
                      : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                  )}
                >
                  <span>Hide Icons</span>
                </button>
              </div>
            </div>

            {/* Icon Style */}
            {m.layout.icons !== false && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-foreground">Icon Shape &amp; Style</label>
                  {m.layout.headerIconStyle && m.layout.headerIconStyle !== 'tinted' && (
                    <button
                      type="button"
                      onClick={() => update((md) => { md.layout.headerIconStyle = 'tinted' })}
                      title="Reset icon style"
                      className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between gap-1.5 p-1 bg-surface-raised/40 rounded-xl border border-border/70 overflow-x-auto">
                  {([
                    { id: 'tinted', label: 'Tinted', boxCls: 'rounded-md bg-primary/15 text-primary border border-primary/20' },
                    { id: 'filled-circle', label: 'Filled Circle', boxCls: 'rounded-full bg-slate-700 text-white' },
                    { id: 'filled-rounded', label: 'Filled Rounded', boxCls: 'rounded-md bg-slate-700 text-white' },
                    { id: 'filled-square', label: 'Filled Square', boxCls: 'rounded-none bg-slate-700 text-white' },
                    { id: 'outline-circle', label: 'Outline Circle', boxCls: 'rounded-full border border-slate-400 text-slate-700' },
                    { id: 'outline-rounded', label: 'Outline Rounded', boxCls: 'rounded-md border border-slate-400 text-slate-700' },
                    { id: 'outline-square', label: 'Outline Square', boxCls: 'rounded-none border border-slate-400 text-slate-700' },
                  ] as const).map((style) => {
                    const active = (m.layout.headerIconStyle ?? 'tinted') === style.id
                    return (
                      <button
                        key={style.id}
                        type="button"
                        title={style.label}
                        onClick={() => update((md) => { md.layout.headerIconStyle = style.id })}
                        className={cn(
                          'flex items-center justify-center w-9 h-9 rounded-lg transition-all cursor-pointer p-1.5 shrink-0',
                          active
                            ? 'bg-background shadow-xs ring-2 ring-primary ring-offset-1 ring-offset-background'
                            : 'hover:bg-muted/80 opacity-75 hover:opacity-100'
                        )}
                      >
                        <span className={cn('flex items-center justify-center w-6 h-6 p-1 transition-transform', style.boxCls)}>
                          <Link className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Photo Settings */}
            <div className="pt-2 border-t border-border/60 space-y-4">
              <Toggle
                label="Show profile photo"
                checked={m.layout.showPhoto ?? false}
                defaultValue={tplDefs.layout.showPhoto ?? false}
                onChange={(v) => update((md) => { md.layout.showPhoto = v })}
              />
              {m.layout.showPhoto && (
                <div className="space-y-3.5 pl-1">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Photo shape</label>
                    <Segmented
                      value={m.layout.photoShape ?? 'rounded'}
                      options={[
                        { value: 'circle', label: 'Circle' },
                        { value: 'rounded', label: 'Rounded' },
                        { value: 'square', label: 'Square' },
                      ]}
                      onChange={(v) => update((md) => { md.layout.photoShape = v })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Photo size</label>
                    <Segmented
                      value={m.layout.photoSize ?? 'm'}
                      options={[
                        { value: 's', label: 'Small' },
                        { value: 'm', label: 'Medium' },
                        { value: 'l', label: 'Large' },
                      ]}
                      onChange={(v) => update((md) => { md.layout.photoSize = v })}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Contact Details Order */}
            <div className="space-y-2 pt-2 border-t border-border/60">
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-foreground">Contact Details Order</label>
                {(m.layout.contactOrder && m.layout.contactOrder.length > 0) && (
                  <button
                    type="button"
                    onClick={() => update((md) => { md.layout.contactOrder = [] })}
                    title="Reset contact order"
                    className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground mb-2">Reorder contact badges and social profile links.</p>
              <div className="space-y-1.5 bg-surface-raised/40 p-2 rounded-xl border border-border/70 max-h-48 overflow-y-auto">
                {sortedContactItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-surface border border-border/60 text-xs text-foreground"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">{item.icon}</span>
                      <span className="font-medium">{item.label}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveContact(idx, 'up')}
                        className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors rounded hover:bg-muted/60"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sortedContactItems.length - 1}
                        onClick={() => moveContact(idx, 'down')}
                        className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors rounded hover:bg-muted/60"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Advanced Settings Accordion */}
            <div className="border border-border/80 rounded-xl overflow-hidden bg-surface">
              <button
                type="button"
                onClick={() => setAdvancedHeaderOpen(!advancedHeaderOpen)}
                className="flex items-center justify-between w-full p-3.5 text-left text-xs font-semibold text-foreground hover:bg-muted/50 transition cursor-pointer select-none"
              >
                <span>Advanced Header Typography</span>
                {advancedHeaderOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
              </button>

              {advancedHeaderOpen && (
                <div className="p-3.5 pt-0 space-y-4 border-t border-border/60 mt-1">
                  <div className="pt-2">
                    <label className="text-xs font-medium text-foreground mb-1.5 block">Name Case</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => update((md) => { md.layout.headerNameStyle = 'normal' })}
                        className={cn(
                          'flex-1 py-2 px-3 rounded-lg border text-xs font-normal transition cursor-pointer flex items-center justify-center',
                          (m.layout.headerNameStyle ?? 'normal') === 'normal'
                            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30 font-medium'
                            : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                        )}
                      >
                        Standard Case
                      </button>
                      <button
                        type="button"
                        onClick={() => update((md) => { md.layout.headerNameStyle = 'uppercase' })}
                        className={cn(
                          'flex-1 py-2 px-3 rounded-lg border text-xs uppercase font-bold tracking-wider transition cursor-pointer flex items-center justify-center',
                          m.layout.headerNameStyle === 'uppercase'
                            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30'
                            : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                        )}
                      >
                        UPPERCASE
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-foreground mb-1.5 block">Professional Title Style</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => update((md) => { md.layout.headerTitleStyle = 'normal' })}
                        className={cn(
                          'flex-1 py-2 px-3 rounded-lg border text-xs font-normal transition cursor-pointer flex items-center justify-center',
                          (m.layout.headerTitleStyle ?? 'normal') === 'normal'
                            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30 font-medium'
                            : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                        )}
                      >
                        Regular
                      </button>
                      <button
                        type="button"
                        onClick={() => update((md) => { md.layout.headerTitleStyle = 'italic' })}
                        className={cn(
                          'flex-1 py-2 px-3 rounded-lg border text-xs italic font-medium transition cursor-pointer flex items-center justify-center',
                          m.layout.headerTitleStyle === 'italic'
                            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30'
                            : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                        )}
                      >
                        Italic
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-foreground mb-1.5 block">Professional Title Position</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => update((md) => { md.layout.headerTitlePosition = 'inline' })}
                        className={cn(
                          'flex-1 py-2 px-3 rounded-lg border text-xs font-medium transition cursor-pointer text-center',
                          m.layout.headerTitlePosition === 'inline'
                            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30 font-semibold'
                            : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                        )}
                      >
                        Inline with Name
                      </button>
                      <button
                        type="button"
                        onClick={() => update((md) => { md.layout.headerTitlePosition = 'below' })}
                        className={cn(
                          'flex-1 py-2 px-3 rounded-lg border text-xs font-medium transition cursor-pointer text-center',
                          (m.layout.headerTitlePosition ?? 'below') === 'below'
                            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30 font-semibold'
                            : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                        )}
                      >
                        Below Name
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. SECTIONS & ENTRIES */}
        {activeSubTab === 'entries' && (
          <div className="space-y-6">
            {/* Section Headings Styling */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-foreground tracking-wider uppercase">Section Headings Appearance</h3>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-muted-foreground">Heading Accent Style</label>
                  {m.layout.sectionHeadingStyle && m.layout.sectionHeadingStyle !== 'accent-underline' && (
                    <button
                      type="button"
                      onClick={() => update((md) => { md.layout.sectionHeadingStyle = 'accent-underline' })}
                      title="Reset heading style"
                      className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {SECTION_HEADING_STYLES.map((style) => {
                    const active = (m.layout.sectionHeadingStyle ?? 'accent-underline') === style.id
                    return (
                      <button
                        key={style.id}
                        type="button"
                        title={style.label}
                        onClick={() => update((md) => { md.layout.sectionHeadingStyle = style.id as typeof md.layout.sectionHeadingStyle })}
                        className={cn(
                          'flex flex-col items-center justify-center h-12 rounded-xl border transition cursor-pointer p-1.5',
                          active
                            ? 'border-primary bg-primary/5 ring-1 ring-primary/40'
                            : 'border-border/80 bg-surface hover:border-primary/40'
                        )}
                      >
                        {style.render(active)}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-muted-foreground">Capitalization</label>
                  {m.typography.uppercaseHeadings === false && (
                    <button
                      type="button"
                      onClick={() => update((md) => { md.typography.uppercaseHeadings = true })}
                      title="Reset capitalization"
                      className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => update((md) => { md.typography.uppercaseHeadings = false })}
                    className={cn(
                      'py-2 px-3 rounded-xl border text-xs font-medium transition cursor-pointer flex items-center justify-center',
                      m.typography.uppercaseHeadings === false
                        ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30 font-semibold'
                        : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                    )}
                  >
                    Capitalize
                  </button>
                  <button
                    type="button"
                    onClick={() => update((md) => { md.typography.uppercaseHeadings = true })}
                    className={cn(
                      'py-2 px-3 rounded-xl border text-xs font-medium transition cursor-pointer flex items-center justify-center',
                      m.typography.uppercaseHeadings !== false
                        ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30 font-semibold'
                        : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                    )}
                  >
                    Uppercase
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-muted-foreground">Icons in Headings</label>
                  {m.layout.sectionIconStyle && m.layout.sectionIconStyle !== 'none' && (
                    <button
                      type="button"
                      onClick={() => update((md) => { md.layout.sectionIconStyle = 'none' })}
                      title="Reset icons"
                      className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['none', 'outline', 'filled'] as const).map((mode) => {
                    const active = (m.layout.sectionIconStyle ?? 'none') === mode
                    const label = mode === 'none' ? 'None' : mode === 'outline' ? 'Outline' : 'Filled'
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => update((md) => { md.layout.sectionIconStyle = mode })}
                        className={cn(
                          'py-2 px-3 rounded-xl border text-xs font-medium transition cursor-pointer flex items-center justify-center',
                          active
                            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30 font-semibold'
                            : 'border-border/80 bg-surface text-muted-foreground hover:border-primary/40'
                        )}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Entry Elements & Lists */}
            <div className="pt-4 border-t border-border/60 space-y-5">
              <h3 className="text-xs font-bold text-foreground tracking-wider uppercase">List Bullets &amp; Dates</h3>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-muted-foreground">Bullet style</label>
                  {m.typography.bulletStyle !== (tplDefs.typography.bulletStyle ?? 'disc') && (
                    <button
                      type="button"
                      onClick={() => update((md) => { md.typography.bulletStyle = tplDefs.typography.bulletStyle ?? 'disc' })}
                      title="Reset bullet style"
                      className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {BULLET_OPTIONS.map(([val, glyph]) => (
                    <button
                      key={val}
                      type="button"
                      title={val[0].toUpperCase() + val.slice(1)}
                      onClick={() => update((md) => { md.typography.bulletStyle = val })}
                      className={cn(
                        'flex h-9 items-center justify-center rounded-md border text-base leading-none transition cursor-pointer',
                        m.typography.bulletStyle === val
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border text-foreground hover:border-primary/50'
                      )}
                    >
                      {glyph}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-muted-foreground">Date display format</label>
                  {m.typography.dateFormat && (
                    <button
                      type="button"
                      onClick={() => update((md) => { md.typography.dateFormat = undefined })}
                      title="Reset date format"
                      className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <Select
                  value={m.typography.dateFormat ?? 'MMM YYYY'}
                  onChange={(v) => update((md) => { md.typography.dateFormat = v })}
                  options={[
                    { value: 'MMM YYYY', label: 'MMM YYYY (e.g. Sep 2023)' },
                    { value: 'MM/YYYY', label: 'MM/YYYY (e.g. 09/2023)' },
                    { value: 'Month YYYY', label: 'Month YYYY (e.g. September 2023)' },
                    { value: 'YYYY', label: 'YYYY (e.g. 2023)' },
                  ]}
                  className="w-full"
                />
              </div>
            </div>

            {/* Layout Variants for Content */}
            <div className="pt-4 border-t border-border/60 space-y-5">
              <h3 className="text-xs font-bold text-foreground tracking-wider uppercase">Section Layout &amp; Badges</h3>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Skills layout style</label>
                <Segmented
                  value={m.layout.skillsStyle ?? 'chips'}
                  options={[
                    { value: 'chips', label: 'Pills' },
                    { value: 'tags', label: 'Tags' },
                    { value: 'inline', label: 'Inline' },
                    { value: 'grid', label: 'Grid' },
                  ]}
                  onChange={(v) => update((md) => { md.layout.skillsStyle = v as typeof md.layout.skillsStyle })}
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Experience entry layout</label>
                <Segmented
                  value={m.layout.entryLayout ?? 'divided'}
                  options={[
                    { value: 'divided', label: 'Divided' },
                    { value: 'timeline', label: 'Timeline' },
                    { value: 'cards', label: 'Cards' },
                    { value: 'grid', label: 'Grid' },
                  ]}
                  onChange={(v) => update((md) => { md.layout.entryLayout = v as typeof md.layout.entryLayout })}
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Education GPA / score placement</label>
                <Segmented
                  value={m.layout.scoreStyle ?? 'inline'}
                  options={[
                    { value: 'inline', label: 'Inline' },
                    { value: 'right', label: 'Right' },
                    { value: 'pill', label: 'Pill' },
                  ]}
                  onChange={(v) => update((md) => { md.layout.scoreStyle = v as typeof md.layout.scoreStyle })}
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Skill &amp; language level rating</label>
                <Segmented
                  value={m.typography.proficiency}
                  options={[
                    { value: 'dots', label: 'Dots' },
                    { value: 'bars', label: 'Bars' },
                    { value: 'stars', label: 'Stars' },
                    { value: 'text', label: 'Text' },
                    { value: 'none', label: 'Off' },
                  ]}
                  onChange={(v) => update((md) => { md.typography.proficiency = v })}
                />
              </div>

              <div className="pt-2 border-t border-border/60 space-y-3">
                <Toggle
                  label="Entry logo &amp; monogram badges"
                  checked={m.layout.showBadges ?? false}
                  defaultValue={false}
                  onChange={(v) => update((md) => { md.layout.showBadges = v })}
                />
                {m.layout.showBadges && (
                  <div className="space-y-3 pl-1">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">Badge shape</label>
                      <Segmented
                        value={m.layout.badgeShape ?? 'rounded'}
                        options={[
                          { value: 'circle', label: 'Circle' },
                          { value: 'rounded', label: 'Rounded' },
                          { value: 'square', label: 'Square' },
                        ]}
                        onChange={(v) => update((md) => { md.layout.badgeShape = v as typeof md.layout.badgeShape })}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">Badge size</label>
                      <Segmented
                        value={m.layout.badgeSize ?? 'm'}
                        options={[
                          { value: 's', label: 'Small' },
                          { value: 'm', label: 'Medium' },
                          { value: 'l', label: 'Large' },
                        ]}
                        onChange={(v) => update((md) => { md.layout.badgeSize = v as typeof md.layout.badgeSize })}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 5. TYPOGRAPHY & SPACING */}
        {activeSubTab === 'typography' && (
          <div className="space-y-6">
            {/* Font Families */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-foreground tracking-wider uppercase">Font Families</h3>
              <FontSelect
                label="Body font"
                value={m.typography.fontFamily}
                defaultValue={tplDefs.typography.fontFamily}
                onChange={(v) => update((md) => { md.typography.fontFamily = v })}
              />
              <FontSelect
                label="Section heading font"
                value={m.typography.headingFamily}
                defaultValue={tplDefs.typography.headingFamily}
                onChange={(v) => update((md) => { md.typography.headingFamily = v })}
                allowInherit
              />
              <FontSelect
                label="Header name font"
                value={m.typography.nameFamily}
                defaultValue={tplDefs.typography.nameFamily}
                onChange={(v) => update((md) => { md.typography.nameFamily = v })}
                allowInherit
              />
            </div>

            {/* Sizing & Scales */}
            <div className="pt-4 border-t border-border/60 space-y-4">
              <h3 className="text-xs font-bold text-foreground tracking-wider uppercase">Font Sizes &amp; Scales</h3>
              <Slider
                label="Body font size"
                value={m.typography.fontSize}
                defaultValue={tplDefs.typography.fontSize}
                min={8}
                max={14}
                step={0.25}
                unit="pt"
                onChange={(v) => update((md) => { md.typography.fontSize = v })}
              />
              <Slider
                label="Heading &amp; name scale multiplier"
                value={m.typography.headingScale}
                defaultValue={tplDefs.typography.headingScale}
                min={1}
                max={2.4}
                step={0.05}
                onChange={(v) => update((md) => { md.typography.headingScale = v })}
                format={(v) => `${v.toFixed(2)}×`}
              />
              <Slider
                label="Line height"
                value={m.typography.lineHeight}
                defaultValue={tplDefs.typography.lineHeight}
                min={1}
                max={2}
                step={0.02}
                onChange={(v) => update((md) => { md.typography.lineHeight = v })}
                format={(v) => v.toFixed(2)}
              />
            </div>

            {/* Spacing & Rhythm */}
            <div className="pt-4 border-t border-border/60 space-y-4">
              <h3 className="text-xs font-bold text-foreground tracking-wider uppercase">Spacing &amp; Rhythm</h3>
              <Slider
                label="Section gap spacing"
                value={m.layout.sectionGap}
                defaultValue={tplDefs.layout.sectionGap}
                min={4}
                max={30}
                step={1}
                unit="pt"
                onChange={(v) => update((md) => { md.layout.sectionGap = v })}
              />
              <Slider
                label="Item gap spacing"
                value={m.layout.itemGap}
                defaultValue={tplDefs.layout.itemGap}
                min={2}
                max={20}
                step={1}
                unit="pt"
                onChange={(v) => update((md) => { md.layout.itemGap = v })}
              />
              <Slider
                label="Letter spacing"
                value={m.typography.letterSpacing}
                defaultValue={tplDefs.typography.letterSpacing}
                min={-0.02}
                max={0.1}
                step={0.005}
                onChange={(v) => update((md) => { md.typography.letterSpacing = v })}
                format={(v) => `${v.toFixed(3)}em`}
              />
            </div>
          </div>
        )}

        {/* 6. COLORS & LINKS */}
        {activeSubTab === 'colors' && (
          <div className="space-y-6">
            {/* Color Palettes */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-foreground tracking-wider uppercase">Document Colors</h3>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-2 block">Preset palettes</label>
                <div className="grid grid-cols-6 gap-2">
                  {PALETTES.map((p) => (
                    <button
                      key={p.name}
                      title={p.name}
                      onClick={() => update((md) => { md.theme.primary = p.color })}
                      className="h-8 w-full rounded-md border border-border transition-transform hover:scale-105 cursor-pointer"
                      style={{
                        background: p.color,
                        outline: m.theme.primary === p.color ? '2px solid hsl(var(--ring))' : undefined,
                        outlineOffset: 2,
                      }}
                    />
                  ))}
                </div>
              </div>

              <ColorField
                label="Primary accent color"
                value={m.theme.primary}
                defaultValue={tplDefs.theme.primary}
                onChange={(v) => update((md) => { md.theme.primary = v })}
              />
              <ColorField
                label="Body text color"
                value={m.theme.text}
                defaultValue={tplDefs.theme.text}
                onChange={(v) => update((md) => { md.theme.text = v })}
              />
              <ColorField
                label="Muted text color"
                value={m.theme.muted}
                defaultValue={tplDefs.theme.muted}
                onChange={(v) => update((md) => { md.theme.muted = v })}
              />
              <ColorField
                label="Page background"
                value={m.theme.background}
                defaultValue={tplDefs.theme.background ?? '#ffffff'}
                onChange={(v) => update((md) => { md.theme.background = v })}
              />

              {twoCol && (
                <div className="pt-2 border-t border-border/60 space-y-4">
                  <h4 className="text-xs font-medium text-foreground">Sidebar Palette</h4>
                  <ColorField
                    label="Sidebar background"
                    value={m.theme.sidebar}
                    defaultValue={tplDefs.theme.sidebar ?? '#ffffff'}
                    onChange={(v) => update((md) => { md.theme.sidebar = v })}
                  />
                  <ColorField
                    label="Sidebar text color"
                    value={m.theme.sidebarText}
                    defaultValue={tplDefs.theme.sidebarText ?? '#0f172a'}
                    onChange={(v) => update((md) => { md.theme.sidebarText = v })}
                  />
                </div>
              )}
            </div>

            {/* Links & Hyperlink Settings */}
            <div className="pt-4 border-t border-border/60 space-y-4">
              <h3 className="text-xs font-bold text-foreground tracking-wider uppercase">Link Styling &amp; Behavior</h3>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Link text style</label>
                <Segmented
                  value={
                    linksSettings.textStyle === 'subtle'
                      ? 'plain'
                      : linksSettings.textStyle === 'colored'
                      ? 'accent'
                      : linksSettings.textStyle === 'colored-underline'
                      ? 'accent-underline'
                      : linksSettings.textStyle
                  }
                  options={[
                    { value: 'plain', label: 'Plain' },
                    { value: 'underline', label: 'Underline' },
                    { value: 'accent', label: 'Accent' },
                    { value: 'accent-underline', label: 'Accent + Underline' },
                  ]}
                  onChange={(v) =>
                    update((md) => {
                      if (!md.links) md.links = LinksSchema.parse({})
                      md.links.textStyle = v as typeof md.links.textStyle
                      md.typography.linkStyle = v as any
                    })
                  }
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Link display format</label>
                <Segmented
                  value={linksSettings.display}
                  options={[
                    { value: 'auto', label: 'Auto' },
                    { value: 'full', label: 'Full URL' },
                    { value: 'domain-username', label: 'Domain / User' },
                    { value: 'custom', label: 'Custom Label' },
                  ]}
                  onChange={(v) =>
                    update((md) => {
                      if (!md.links) md.links = LinksSchema.parse({})
                      md.links.display = v as typeof md.links.display
                    })
                  }
                />
              </div>

              <Toggle
                label="Enable clickable PDF hyperlinks"
                checked={linksSettings.pdfHyperlinks}
                defaultValue={true}
                onChange={(v) =>
                  update((md) => {
                    if (!md.links) md.links = LinksSchema.parse({})
                    md.links.pdfHyperlinks = v
                  })
                }
              />

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Long URL wrapping behavior</label>
                <Select
                  value={linksSettings.longUrlBehavior}
                  onChange={(v) =>
                    update((md) => {
                      if (!md.links) md.links = LinksSchema.parse({})
                      md.links.longUrlBehavior = v as typeof md.links.longUrlBehavior
                    })
                  }
                  options={[
                    { value: 'auto', label: 'Auto' },
                    { value: 'wrap', label: 'Wrap text' },
                    { value: 'truncate', label: 'Truncate text' },
                    { value: 'domain-only', label: 'Domain only' },
                  ]}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
