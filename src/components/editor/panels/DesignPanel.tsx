import { useState } from 'react'
import type { ResumeDocument } from '@/core/types/document'
import type { Metadata } from '@/core/types/metadata'
import { useResumeStore } from '@/core/store/useResumeStore'
import { useAppStore } from '@/core/store/useAppStore'
import { cn } from '@/shared/utils'
import { Slider, Toggle, Segmented, ColorField, FieldGroup } from '@/shared/ui'
import { Select } from 'antd'
import { FontSelect } from '../fields/FontSelect'
import { HEADER_STYLES, HeaderMini } from '@/templates/_shared/headerStyles'
import { SectionsOrganizer } from '../SectionsOrganizer'
import { MixLayoutBuilder } from '../MixLayoutBuilder'
import { sectionIconFor } from '@/components/icons/sectionIcons'
import { DEFAULT_LABELS, sectionHasContent } from '@/core/sections'
import { adaptSectionsToColumns } from '@/features/templates/templateApply'
import { getTemplate } from '@/templates/registry'
import { GripVertical, LayoutTemplate, User, ShieldCheck, RotateCcw, Sparkles, Link, Smile, ChevronDown, ChevronUp } from 'lucide-react'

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

type SubTab =
  | 'document'
  | 'layout'
  | 'header'
  | 'photo'
  | 'headings'
  | 'entries'
  | 'links'
  | 'font'
  | 'fontSize'
  | 'spacing'
  | 'colors'
  | 'footer'

const SUB_TABS: { id: SubTab; label: string }[] = [
  { id: 'document', label: 'Document' },
  { id: 'layout', label: 'Layout' },
  { id: 'header', label: 'Header' },
  { id: 'photo', label: 'Photo' },
  { id: 'headings', label: 'Headings' },
  { id: 'entries', label: 'Entries' },
  { id: 'links', label: 'Links' },
  { id: 'font', label: 'Font' },
  { id: 'fontSize', label: 'Font Size' },
  { id: 'spacing', label: 'Spacing' },
  { id: 'colors', label: 'Colors' },
  { id: 'footer', label: 'Footer' },
]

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

const syncSidebarColorsIfWhite = (md: Metadata) => {
  if (isWhiteBgColor(md.theme.background)) {
    md.theme.sidebar = md.theme.background || '#ffffff'
    md.theme.sidebarText = md.theme.text || '#0f172a'
  }
}

export function DesignPanel({ doc }: { doc: ResumeDocument }) {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('layout')
  const [advancedOpen, setAdvancedOpen] = useState(true)
  const update = useResumeStore((s) => s.updateMetadata)
  const toast = useAppStore((s) => s.toast)
  const m = doc.metadata
  const twoCol = m.layout.columns === 2

  const tpl = getTemplate(m.template)
  const tplDefs = tpl.defaults

  const activeTabObj = SUB_TABS.find((t) => t.id === activeSubTab)

  const resetCurrentTab = () => {
    update((md) => {
      switch (activeSubTab) {
        case 'document':
          md.page.format = 'A4'
          md.page.margin = 16
          md.page.autoFit = false
          break
        case 'layout': {
          md.layout.columns = tplDefs.layout.columns
          md.layout.sidebar = tplDefs.layout.sidebar
          md.layout.sidebarWidth = tplDefs.layout.sidebarWidth
          md.layout.headerStyle = tplDefs.layout.columns === 1 ? 'standard' : (tplDefs.layout.headerStyle ?? 'standard')
          const { main, aside } = adaptSectionsToColumns(
            md.layout.main,
            md.layout.aside,
            tplDefs.layout,
            doc.content
          )
          md.layout.main = main
          md.layout.aside = aside
          if (tplDefs.layout.columns === 2 && isWhiteBgColor(md.theme.background)) {
            md.theme.sidebar = md.theme.background || '#ffffff'
            md.theme.sidebarText = md.theme.text || '#0f172a'
          }
          break
        }
        case 'fontSize':
          md.typography.fontSize = tplDefs.typography.fontSize
          md.typography.headingScale = tplDefs.typography.headingScale
          md.typography.lineHeight = tplDefs.typography.lineHeight
          break
        case 'spacing':
          md.page.margin = 16
          md.layout.sectionGap = tplDefs.layout.sectionGap
          md.layout.itemGap = tplDefs.layout.itemGap
          md.typography.letterSpacing = tplDefs.typography.letterSpacing
          break
        case 'entries':
          md.typography.bulletStyle = tplDefs.typography.bulletStyle ?? 'disc'
          md.typography.proficiency = tplDefs.typography.proficiency ?? 'dots'
          break
        case 'headings':
          md.layout.sectionHeadingStyle = 'accent-underline'
          md.typography.uppercaseHeadings = true
          md.layout.sectionIconStyle = 'none'
          md.typography.headingFamily = tplDefs.typography.headingFamily
          md.typography.headingScale = tplDefs.typography.headingScale
          break
        case 'font':
          md.typography.fontFamily = tplDefs.typography.fontFamily
          md.typography.headingFamily = tplDefs.typography.headingFamily
          md.typography.nameFamily = tplDefs.typography.nameFamily
          break
        case 'colors':
          md.theme.primary = tplDefs.theme.primary
          md.theme.text = tplDefs.theme.text
          md.theme.muted = tplDefs.theme.muted
          md.theme.background = tplDefs.theme.background ?? '#ffffff'
          md.theme.sidebar = tplDefs.theme.sidebar ?? '#ffffff'
          md.theme.sidebarText = tplDefs.theme.sidebarText ?? '#0f172a'
          break
        case 'header':
          md.layout.headerStyle = tplDefs.layout.headerStyle ?? 'standard'
          md.layout.headerAlign = 'left'
          md.layout.headerDetailsArrangement = 'inline'
          md.layout.headerIconStyle = 'tinted'
          md.layout.headerNameStyle = 'normal'
          md.layout.headerTitleStyle = 'normal'
          md.layout.headerTitlePosition = 'below'
          md.layout.icons = tplDefs.layout.icons ?? true
          break
        case 'photo':
          md.layout.showPhoto = tplDefs.layout.showPhoto ?? false
          md.layout.photoShape = tplDefs.layout.photoShape ?? 'rounded'
          md.layout.photoSize = tplDefs.layout.photoSize ?? 'm'
          break
        case 'links':
          md.layout.icons = tplDefs.layout.icons ?? true
          break
        case 'footer':
          md.page.autoFit = false
          break
      }
    })
    toast(`Reset ${activeTabObj?.label} to ${tpl.name} template defaults`, 'info')
  }

  const resetAllDesign = () => {
    update((md) => {
      md.theme = { ...tplDefs.theme }
      md.typography = { ...tplDefs.typography }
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
      md.layout.showPhoto = tplDefs.layout.showPhoto
      md.layout.photoShape = tplDefs.layout.photoShape
      md.layout.photoSize = tplDefs.layout.photoSize
      md.layout.sectionGap = tplDefs.layout.sectionGap
      md.layout.itemGap = tplDefs.layout.itemGap
      const { main, aside } = adaptSectionsToColumns(
        md.layout.main,
        md.layout.aside,
        tplDefs.layout,
        doc.content
      )
      md.layout.main = main
      md.layout.aside = aside
      md.page.margin = 16
      md.page.autoFit = false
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
      <div className="w-30 shrink-0 border-r border-border/80 pr-2.5 flex flex-col justify-between select-none py-1">
        <div className="flex flex-col gap-0.5">
          {SUB_TABS.map((tab) => {
            const active = activeSubTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={cn(
                  'relative flex items-center px-2.5 py-1.5 text-[13px] font-medium transition-colors text-left rounded-md',
                  active
                    ? 'text-primary font-semibold bg-primary/10'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                )}
              >
                {active && (
                  <span className="absolute -left-2 top-1/2 -translate-y-1/2 h-4 w-1 rounded-r-full bg-primary" />
                )}
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Global Reset Button */}
        <div className="pt-3 border-t border-border/70 mt-2">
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
            <h2 className="text-xl font-bold tracking-tight text-foreground">{activeTabObj?.label}</h2>
            <p className="text-[11px] text-muted-foreground">Template: <span className="font-semibold text-foreground">{tpl.name}</span></p>
          </div>
          <button
            type="button"
            onClick={resetCurrentTab}
            className="btn-ghost btn-xs text-xs text-muted-foreground hover:text-foreground hover:bg-muted/80 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border/80 transition-colors cursor-pointer"
            title={`Reset ${activeTabObj?.label} to ${tpl.name} template defaults`}
          >
            <RotateCcw className="w-3.5 h-3.5 text-primary" />
            <span>Reset to default</span>
          </button>
        </div>

        {/* 1. DOCUMENT */}
        {activeSubTab === 'document' && (
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-muted-foreground">Page size</label>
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
              label="Margins"
              value={m.page.margin}
              defaultValue={16}
              min={6}
              max={30}
              step={1}
              unit="mm"
              onChange={(v) => update((md) => { md.page.margin = v })}
            />
            <Toggle
              label="Fit to one page"
              checked={m.page.autoFit}
              defaultValue={false}
              onChange={(v) => update((md) => { md.page.autoFit = v })}
            />
            <p className="-mt-2 text-[11px] text-muted-foreground">Auto-shrinks type &amp; spacing so a near-full resume fits one page.</p>
          </div>
        )}

        {/* 2. LAYOUT */}
        {activeSubTab === 'layout' && (
          <MixLayoutBuilder doc={doc} />
        )}

        {/* 4. FONT SIZE */}
        {activeSubTab === 'fontSize' && (
          <div className="space-y-5">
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
              label="Name size"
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
        )}

        {/* 5. SPACING */}
        {activeSubTab === 'spacing' && (
          <div className="space-y-5">
            <Slider
              label="Page Margins"
              value={m.page.margin}
              defaultValue={16}
              min={6}
              max={30}
              step={1}
              unit="mm"
              onChange={(v) => update((md) => { md.page.margin = v })}
            />
            <Slider
              label="Section spacing"
              value={m.layout.sectionGap}
              defaultValue={tplDefs.layout.sectionGap}
              min={4}
              max={30}
              step={1}
              unit="pt"
              onChange={(v) => update((md) => { md.layout.sectionGap = v })}
            />
            <Slider
              label="Item spacing"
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
        )}

        {/* 6. ENTRIES */}
        {activeSubTab === 'entries' && (
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-muted-foreground">Bullet style</label>
                {m.typography.bulletStyle !== (tplDefs.typography.bulletStyle ?? 'disc') && (
                  <button
                    type="button"
                    onClick={() => update((md) => { md.typography.bulletStyle = tplDefs.typography.bulletStyle ?? 'disc' })}
                    title={`Reset bullet style to default (${tplDefs.typography.bulletStyle ?? 'disc'})`}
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
                      'flex h-9 items-center justify-center rounded-md border text-base leading-none transition',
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
                <label className="text-xs font-medium text-muted-foreground">Skill &amp; language level rating</label>
                {m.typography.proficiency !== (tplDefs.typography.proficiency ?? 'dots') && (
                  <button
                    type="button"
                    onClick={() => update((md) => { md.typography.proficiency = tplDefs.typography.proficiency ?? 'dots' })}
                    title={`Reset rating to default (${tplDefs.typography.proficiency ?? 'dots'})`}
                    className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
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
          </div>
        )}

        {/* 7. HEADINGS */}
        {activeSubTab === 'headings' && (
          <div className="space-y-6">
            {/* 1. Style */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-foreground">Style</label>
                {m.layout.sectionHeadingStyle && m.layout.sectionHeadingStyle !== 'accent-underline' && (
                  <button
                    type="button"
                    onClick={() => update((md) => { md.layout.sectionHeadingStyle = 'accent-underline' })}
                    title="Reset style to default"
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

            {/* 2. Capitalization */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-foreground">Capitalization</label>
                {m.typography.uppercaseHeadings === false && (
                  <button
                    type="button"
                    onClick={() => update((md) => { md.typography.uppercaseHeadings = true })}
                    title="Reset capitalization to uppercase"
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

            {/* 3. Icons */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-foreground">Icons</label>
                {m.layout.sectionIconStyle && m.layout.sectionIconStyle !== 'none' && (
                  <button
                    type="button"
                    onClick={() => update((md) => { md.layout.sectionIconStyle = 'none' })}
                    title="Reset icons to none"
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

            {/* 4. Heading Font & Scale */}
            <div className="pt-2 border-t border-border/60 space-y-4">
              <FontSelect
                label="Heading font"
                value={m.typography.headingFamily}
                defaultValue={tplDefs.typography.headingFamily}
                onChange={(v) => update((md) => { md.typography.headingFamily = v })}
                allowInherit
              />
              <Slider
                label="Heading scale"
                value={m.typography.headingScale}
                defaultValue={tplDefs.typography.headingScale}
                min={1}
                max={2.4}
                step={0.05}
                onChange={(v) => update((md) => { md.typography.headingScale = v })}
                format={(v) => `${v.toFixed(2)}×`}
              />
            </div>
          </div>
        )}

        {/* 8. FONT */}
        {activeSubTab === 'font' && (
          <div className="space-y-5">
            <FontSelect
              label="Body font"
              value={m.typography.fontFamily}
              defaultValue={tplDefs.typography.fontFamily}
              onChange={(v) => update((md) => { md.typography.fontFamily = v })}
            />
            <FontSelect
              label="Heading font"
              value={m.typography.headingFamily}
              defaultValue={tplDefs.typography.headingFamily}
              onChange={(v) => update((md) => { md.typography.headingFamily = v })}
              allowInherit
            />
            <FontSelect
              label="Name font"
              value={m.typography.nameFamily}
              defaultValue={tplDefs.typography.nameFamily}
              onChange={(v) => update((md) => { md.typography.nameFamily = v })}
              allowInherit
            />
          </div>
        )}

        {/* 9. COLORS */}
        {activeSubTab === 'colors' && (
          <div className="space-y-5">
            <div>
              <label className="label mb-2">Preset palettes</label>
              <div className="grid grid-cols-6 gap-2">
                {PALETTES.map((p) => (
                  <button
                    key={p.name}
                    title={p.name}
                    onClick={() => update((md) => { md.theme.primary = p.color })}
                    className="h-8 w-full rounded-md border border-border transition-transform hover:scale-110"
                    style={{ background: p.color, outline: m.theme.primary === p.color ? '2px solid hsl(var(--ring))' : undefined, outlineOffset: 2 }}
                  />
                ))}
              </div>
            </div>
            <ColorField
              label="Primary accent"
              value={m.theme.primary}
              defaultValue={tplDefs.theme.primary}
              onChange={(v) => update((md) => { md.theme.primary = v })}
            />
            <ColorField
              label="Body text"
              value={m.theme.text}
              defaultValue={tplDefs.theme.text}
              onChange={(v) => update((md) => { md.theme.text = v })}
            />
            <ColorField
              label="Muted text"
              value={m.theme.muted}
              defaultValue={tplDefs.theme.muted}
              onChange={(v) => update((md) => { md.theme.muted = v })}
            />
            <ColorField
              label="Background"
              value={m.theme.background}
              defaultValue={tplDefs.theme.background ?? '#ffffff'}
              onChange={(v) => update((md) => { md.theme.background = v })}
            />
            {twoCol && (
              <>
                <ColorField
                  label="Sidebar background"
                  value={m.theme.sidebar}
                  defaultValue={tplDefs.theme.sidebar ?? '#ffffff'}
                  onChange={(v) => update((md) => { md.theme.sidebar = v })}
                />
                <ColorField
                  label="Sidebar text"
                  value={m.theme.sidebarText}
                  defaultValue={tplDefs.theme.sidebarText ?? '#0f172a'}
                  onChange={(v) => update((md) => { md.theme.sidebarText = v })}
                />
              </>
            )}
          </div>
        )}

        {/* 10. HEADER */}
        {activeSubTab === 'header' && (
          <div className="space-y-6">
            {/* 1. Text Alignment */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-foreground">Text Alignment</label>
                {m.layout.headerAlign && m.layout.headerAlign !== 'left' && (
                  <button
                    type="button"
                    onClick={() => update((md) => { md.layout.headerAlign = 'left' })}
                    title="Reset text alignment to default"
                    className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {/* Left */}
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

                {/* Center */}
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

            {/* 2. Details Arrangement */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-foreground">Details Arrangement</label>
                {((m.layout.headerDetailsArrangement && m.layout.headerDetailsArrangement !== 'inline') || m.layout.icons === false) && (
                  <button
                    type="button"
                    onClick={() => update((md) => {
                      md.layout.headerDetailsArrangement = 'inline'
                      md.layout.icons = true
                    })}
                    title="Reset details arrangement to default"
                    className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
              
              {/* Row 1: 3 cards for layout */}
              <div className="grid grid-cols-3 gap-2 mb-2.5">
                {/* 1 Column / Stacked list */}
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

                {/* Inline wrapping flow */}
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

                {/* 2-Column Grid */}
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

              {/* Row 2: Icon vs None */}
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
                  <span>Icon</span>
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
                  <span>None</span>
                </button>
              </div>
            </div>

            {/* 3. Icon Style */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-foreground">Icon Style</label>
                {m.layout.headerIconStyle && m.layout.headerIconStyle !== 'tinted' && (
                  <button
                    type="button"
                    onClick={() => update((md) => { md.layout.headerIconStyle = 'tinted' })}
                    title="Reset icon style to default"
                    className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between gap-1.5 p-1 bg-surface-raised/40 rounded-xl border border-border/70">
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
                        'flex items-center justify-center w-9 h-9 rounded-lg transition-all cursor-pointer p-1.5',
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

            {/* 4. Advanced Settings Accordion */}
            <div className="border border-border/80 rounded-xl overflow-hidden bg-surface">
              <button
                type="button"
                onClick={() => setAdvancedOpen(!advancedOpen)}
                className="flex items-center justify-between w-full p-3.5 text-left text-xs font-semibold text-foreground hover:bg-muted/50 transition cursor-pointer select-none"
              >
                <span>Advanced Settings</span>
                {advancedOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
              </button>

              {advancedOpen && (
                <div className="p-3.5 pt-0 space-y-4 border-t border-border/60 mt-1">
                  {/* Name Style */}
                  <div className="pt-2">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-foreground">Name Style</label>
                      {m.layout.headerNameStyle && m.layout.headerNameStyle !== 'normal' && (
                        <button
                          type="button"
                          onClick={() => update((md) => { md.layout.headerNameStyle = 'normal' })}
                          title="Reset name style"
                          className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      )}
                    </div>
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
                        Aa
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
                        Aa
                      </button>
                    </div>
                  </div>

                  {/* Professional Title Style */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-foreground">Professional Title Style</label>
                      {m.layout.headerTitleStyle && m.layout.headerTitleStyle !== 'normal' && (
                        <button
                          type="button"
                          onClick={() => update((md) => { md.layout.headerTitleStyle = 'normal' })}
                          title="Reset title style"
                          className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      )}
                    </div>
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
                        Aa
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
                        Aa
                      </button>
                    </div>
                  </div>

                  {/* Professional Title Position */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-foreground">Professional Title Position</label>
                      {m.layout.headerTitlePosition && m.layout.headerTitlePosition !== 'below' && (
                        <button
                          type="button"
                          onClick={() => update((md) => { md.layout.headerTitlePosition = 'below' })}
                          title="Reset title position"
                          className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      )}
                    </div>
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
                        Try Same Line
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
                        Below
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 11. PHOTO */}
        {activeSubTab === 'photo' && (
          <div className="space-y-5">
            <Toggle
              label="Show photo"
              checked={m.layout.showPhoto}
              defaultValue={tplDefs.layout.showPhoto ?? false}
              onChange={(v) => update((md) => { md.layout.showPhoto = v })}
            />
            {m.layout.showPhoto && (
              <>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-muted-foreground">Photo shape</label>
                    {m.layout.photoShape !== (tplDefs.layout.photoShape ?? 'rounded') && (
                      <button
                        type="button"
                        onClick={() => update((md) => { md.layout.photoShape = tplDefs.layout.photoShape ?? 'rounded' })}
                        title={`Reset photo shape to default (${tplDefs.layout.photoShape ?? 'rounded'})`}
                        className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <Segmented
                    value={m.layout.photoShape}
                    options={[
                      { value: 'circle', label: 'Circle' },
                      { value: 'rounded', label: 'Rounded' },
                      { value: 'square', label: 'Square' },
                    ]}
                    onChange={(v) => update((md) => { md.layout.photoShape = v })}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-muted-foreground">Photo size</label>
                    {m.layout.photoSize !== (tplDefs.layout.photoSize ?? 'm') && (
                      <button
                        type="button"
                        onClick={() => update((md) => { md.layout.photoSize = tplDefs.layout.photoSize ?? 'm' })}
                        title={`Reset photo size to default (${tplDefs.layout.photoSize ?? 'm'})`}
                        className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-1 rounded cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <Segmented
                    value={m.layout.photoSize}
                    options={[
                      { value: 's', label: 'Small' },
                      { value: 'm', label: 'Medium' },
                      { value: 'l', label: 'Large' },
                    ]}
                    onChange={(v) => update((md) => { md.layout.photoSize = v })}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* 12. LINKS */}
        {activeSubTab === 'links' && (
          <div className="space-y-5">
            <Toggle
              label="Show contact &amp; link icons"
              checked={m.layout.icons}
              defaultValue={tplDefs.layout.icons ?? true}
              onChange={(v) => update((md) => { md.layout.icons = v })}
            />
            {m.layout.icons && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Icon Style</label>
                <Select
                  value={m.layout.headerIconStyle ?? tplDefs.layout.headerIconStyle ?? 'tinted'}
                  onChange={(v) => update((md) => { md.layout.headerIconStyle = v })}
                  options={[
                    { value: 'plain', label: 'Plain' },
                    { value: 'tinted', label: 'Tinted' },
                    { value: 'filled-circle', label: 'Solid Circle' },
                    { value: 'filled-rounded', label: 'Solid Rounded' },
                    { value: 'filled-square', label: 'Solid Square' },
                    { value: 'outline-circle', label: 'Outline Circle' },
                    { value: 'outline-rounded', label: 'Outline Rounded' },
                    { value: 'outline-square', label: 'Outline Square' },
                  ]}
                  className="w-full"
                />
              </div>
            )}
            <p className="text-xs text-muted-foreground">Website and profile link URLs render as clickable hyperlinks on exported PDFs.</p>
          </div>
        )}

        {/* 13. FOOTER */}
        {activeSubTab === 'footer' && (
          <div className="space-y-5">
            <Toggle
              label="Fit to single page"
              checked={m.page.autoFit}
              defaultValue={false}
              onChange={(v) => update((md) => { md.page.autoFit = v })}
            />
            <p className="text-xs text-muted-foreground">Adjusts bottom padding and section margins automatically for page balance.</p>
          </div>
        )}
      </div>
    </div>
  )
}
