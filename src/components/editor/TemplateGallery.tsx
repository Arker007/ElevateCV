import { memo, useMemo, useState, useRef, useEffect } from 'react'
import { Check, ShieldCheck, Sparkles, Search, Maximize2, LayoutGrid, Palette, Type } from 'lucide-react'
import { Tag, Tooltip, Input, Segmented, Button } from 'antd'
import type { ResumeDocument } from '@/core/types/document'
import type { TemplateConfig } from '@/core/types/template'
import { TEMPLATES } from '@/templates/registry'
import { applyTemplateToMetadata } from '@/features/templates/templateApply'
import { useResumeStore } from '@/core/store/useResumeStore'
import { useAppStore } from '@/core/store/useAppStore'
import { PreviewThumb } from '@/components/preview/PreviewThumb'
import { TemplatePreviewModal } from './TemplatePreviewModal'
import { cn } from '@/shared/utils'
import { SAMPLE_CONTENT } from '@/data/sample'

export type TemplateCategory = 'all' | 'single-column' | 'two-column' | 'modern' | 'classic' | 'creative' | 'photo'

const CATEGORIES: { id: TemplateCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'single-column', label: '1-Column' },
  { id: 'two-column', label: '2-Column' },
  { id: 'modern', label: 'Modern' },
  { id: 'classic', label: 'Classic' },
  { id: 'creative', label: 'Creative' },
  { id: 'photo', label: 'Photo' },
]

function matchesCategory(tpl: (typeof TEMPLATES)[number], cat: TemplateCategory): boolean {
  if (cat === 'all') return true
  if (cat === 'single-column') return (tpl.defaults.layout.columns ?? 1) === 1
  if (cat === 'two-column') return (tpl.defaults.layout.columns ?? 1) === 2
  if (cat === 'photo') return !!tpl.defaults.layout.showPhoto || tpl.tags.includes('photo')
  if (cat === 'creative')
    return (
      tpl.tags.includes('creative') ||
      tpl.tags.includes('premium') ||
      tpl.id.includes('onyx') ||
      tpl.id.includes('obsidian')
    )
  if (cat === 'classic')
    return (
      tpl.tags.includes('classic') ||
      tpl.tags.includes('academic') ||
      tpl.tags.includes('executive') ||
      tpl.tags.includes('elegant')
    )
  if (cat === 'modern')
    return tpl.tags.includes('modern') || tpl.tags.includes('technical') || tpl.tags.includes('compact')
  return true
}

export function TemplateGallery({ doc }: { doc: ResumeDocument }) {
  const applyTemplate = useResumeStore((s) => s.applyTemplate)
  const toast = useAppStore((s) => s.toast)
  const current = doc.metadata.template

  const [category, setCategory] = useState<TemplateCategory>('all')
  const [search, setSearch] = useState('')
  const [previewTemplate, setPreviewTemplate] = useState<TemplateConfig | null>(null)

  const previewBase = useMemo(() => {
    const isBlank =
      !doc.content.basics.name &&
      !doc.content.work?.length &&
      !doc.content.education?.length &&
      !doc.content.skills?.length
    return isBlank ? { ...doc, content: SAMPLE_CONTENT } : doc
  }, [doc])

  // Compute category counts dynamically
  const categoryCounts = useMemo(() => {
    const counts: Record<TemplateCategory, number> = {
      all: TEMPLATES.length,
      'single-column': 0,
      'two-column': 0,
      modern: 0,
      classic: 0,
      creative: 0,
      photo: 0,
    }
    for (const tpl of TEMPLATES) {
      if ((tpl.defaults.layout.columns ?? 1) === 1) counts['single-column']++
      if ((tpl.defaults.layout.columns ?? 1) === 2) counts['two-column']++
      if (matchesCategory(tpl, 'modern')) counts.modern++
      if (matchesCategory(tpl, 'classic')) counts.classic++
      if (matchesCategory(tpl, 'creative')) counts.creative++
      if (matchesCategory(tpl, 'photo')) counts.photo++
    }
    return counts
  }, [])

  const filteredTemplates = useMemo(() => {
    return TEMPLATES.filter((tpl) => {
      const matchCat = matchesCategory(tpl, category)
      if (!matchCat) return false
      if (!search.trim()) return true
      const q = search.toLowerCase()
      const fontName = tpl.defaults.typography.fontFamily?.toLowerCase() ?? ''
      const headingFont = tpl.defaults.typography.headingFamily?.toLowerCase() ?? ''
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        fontName.includes(q) ||
        headingFont.includes(q) ||
        tpl.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [category, search])

  return (
    <div className="space-y-3.5">
      {/* Header Info Toolbar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-border/80 bg-muted/30">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary shrink-0" />
          <span className="text-xs font-semibold text-foreground">
            {TEMPLATES.length} ATS-Friendly Templates
          </span>
        </div>
        <span className="text-[11px] text-muted-foreground">
          Showing {filteredTemplates.length} of {TEMPLATES.length}
        </span>
      </div>

      {/* Category Tabs & Search */}
      <div className="space-y-2">
        <div className="overflow-x-auto pb-1 no-scrollbar">
          <Segmented
            size="small"
            value={category}
            onChange={(val) => setCategory(val as TemplateCategory)}
            options={CATEGORIES.map((c) => ({
              value: c.id,
              label: (
                <span className="text-[11px] font-medium px-1.5 py-0.5 whitespace-nowrap">
                  {c.label} ({categoryCounts[c.id]})
                </span>
              ),
            }))}
          />
        </div>

        {/* Search bar */}
        <Input
          prefix={<Search className="h-3.5 w-3.5 text-muted-foreground mr-1" />}
          placeholder="Search by name, tag, font (e.g. Inter, Serif, 2-Col)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          allowClear
          size="small"
          className="text-xs rounded-lg"
        />
      </div>

      {/* Grid of Templates */}
      {filteredTemplates.length === 0 ? (
        <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
          No templates match "{search}". Try another category or search query.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {filteredTemplates.map((tpl) => (
            <TemplateCard
              key={tpl.id}
              tpl={tpl}
              doc={previewBase}
              active={current === tpl.id}
              onPick={() => {
                applyTemplate(tpl.defaults)
                toast(`Switched to ${tpl.name}`, 'success')
              }}
              onInspect={() => setPreviewTemplate(tpl)}
            />
          ))}
        </div>
      )}

      {/* Big Modal Preview */}
      <TemplatePreviewModal
        open={!!previewTemplate}
        template={previewTemplate}
        doc={previewBase}
        onClose={() => setPreviewTemplate(null)}
        onSelectTemplate={(tpl) => setPreviewTemplate(tpl)}
      />
    </div>
  )
}

function LazyTemplateThumbnail({
  doc,
  tpl,
}: {
  doc: ResumeDocument
  tpl: (typeof TEMPLATES)[number]
}) {
  const [isVisible, setIsVisible] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '150px 0px' }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const primaryColor = tpl.defaults.theme.primary || '#3b82f6'

  return (
    <div
      ref={containerRef}
      className="relative flex justify-center items-center overflow-hidden border-b border-border/60 bg-white p-2 min-h-[170px] w-full"
    >
      {isVisible ? (
        <VisibleThumbnail doc={doc} tpl={tpl} />
      ) : (
        <div className="w-[150px] h-[212px] bg-slate-50/80 rounded-xs p-3 flex flex-col justify-between select-none border border-slate-200/50">
          <div className="space-y-1.5">
            <div className="h-2.5 w-3/4 rounded-xs" style={{ backgroundColor: primaryColor, opacity: 0.8 }} />
            <div className="h-1.5 w-1/2 bg-slate-200 rounded-xs" />
            <div className="h-[1px] w-full bg-slate-200 rounded-xs mt-2" />
          </div>
          <div className="space-y-1.5 flex-1 mt-3">
            <div className="h-1.5 w-full bg-slate-200/80 rounded-xs" />
            <div className="h-1.5 w-5/6 bg-slate-200/80 rounded-xs" />
            <div className="h-1.5 w-4/6 bg-slate-200/80 rounded-xs" />
            <div className="h-1.5 w-full bg-slate-200/80 rounded-xs mt-2" />
            <div className="h-1.5 w-3/4 bg-slate-200/80 rounded-xs" />
          </div>
        </div>
      )}
    </div>
  )
}

const VisibleThumbnail = memo(function VisibleThumbnail({
  doc,
  tpl,
}: {
  doc: ResumeDocument
  tpl: (typeof TEMPLATES)[number]
}) {
  const previewDoc = useMemo<ResumeDocument>(
    () => ({
      ...doc,
      metadata: applyTemplateToMetadata(doc.metadata, tpl.defaults, doc.content),
    }),
    [doc, tpl.defaults]
  )

  return <PreviewThumb doc={previewDoc} width={150} disableResize />
})

const TemplateCard = memo(function TemplateCard({
  tpl,
  doc,
  active,
  onPick,
  onInspect,
}: {
  tpl: (typeof TEMPLATES)[number]
  doc: ResumeDocument
  active: boolean
  onPick: () => void
  onInspect: () => void
}) {
  const cols = tpl.defaults.layout.columns ?? 1
  const font = tpl.defaults.typography.fontFamily ?? 'Inter'
  const primaryColor = tpl.defaults.theme.primary || '#3b82f6'

  return (
    <div
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-xl border bg-surface text-left transition-all duration-200 shadow-2xs hover:shadow-md hover:-translate-y-0.5',
        active
          ? 'border-primary ring-2 ring-primary/40 shadow-sm'
          : 'border-border hover:border-primary/60'
      )}
    >
      {/* Thumbnail Container */}
      <div className="relative cursor-pointer" onClick={onInspect}>
        <LazyTemplateThumbnail doc={doc} tpl={tpl} />

        {/* Hover Overlay */}
        <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center gap-2 p-2 backdrop-blur-[1px] z-10">
          <Button
            type="primary"
            size="small"
            icon={<Maximize2 className="h-3.5 w-3.5" />}
            onClick={(e) => {
              e.stopPropagation()
              onInspect()
            }}
            className="text-xs font-medium shadow-md flex items-center gap-1 cursor-pointer"
          >
            Big Preview
          </Button>

          <Button
            size="small"
            onClick={(e) => {
              e.stopPropagation()
              onPick()
            }}
            className={cn(
              'text-xs font-medium border-none shadow-xs cursor-pointer',
              active ? 'bg-primary text-white font-semibold' : 'bg-white/95 hover:bg-white text-slate-800'
            )}
          >
            {active ? 'Active' : 'Apply'}
          </Button>
        </div>

        {/* Top Badges */}
        <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-none z-20">
          <Tag className="m-0 border-none bg-slate-900/80 text-white text-[10px] px-1.5 py-0 font-medium rounded shadow-xs">
            {cols === 2 ? '2-Col' : '1-Col'}
          </Tag>

          {active ? (
            <Tag
              color="blue"
              className="m-0 border-none font-semibold flex items-center gap-1 shadow-xs"
            >
              <Check className="h-3 w-3" />
              Active
            </Tag>
          ) : tpl.atsSafe ? (
            <Tag color="success" className="m-0 border-none text-[10px] px-1.5 py-0 flex items-center gap-1 shadow-xs">
              <ShieldCheck className="h-3 w-3" />
              ATS
            </Tag>
          ) : null}
        </div>
      </div>

      {/* Template Details & Quick Actions Footer */}
      <div className="p-2.5 bg-surface flex flex-col gap-2">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-xs font-semibold text-foreground truncate cursor-pointer hover:text-primary" onClick={onInspect}>
            {tpl.name}
          </span>
          <span
            className="w-3 h-3 rounded-full shrink-0 border border-border/80 shadow-2xs"
            style={{ backgroundColor: primaryColor }}
            title={`Primary Color: ${primaryColor}`}
          />
        </div>

        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
          <span className="truncate max-w-[90px]" title={font}>
            {font}
          </span>
          <button
            type="button"
            onClick={onPick}
            className={cn(
              'px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer',
              active
                ? 'bg-primary/10 text-primary font-semibold'
                : 'bg-muted hover:bg-primary hover:text-white text-muted-foreground'
            )}
          >
            {active ? 'Selected' : 'Use'}
          </button>
        </div>
      </div>
    </div>
  )
})
