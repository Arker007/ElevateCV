import { useEffect, useMemo, useState } from 'react'
import { Modal, Button, Tag, Tooltip, Divider } from 'antd'
import {
  ChevronLeft,
  ChevronRight,
  Check,
  ShieldCheck,
  Sparkles,
  Palette,
  Type,
  LayoutGrid,
  UserCheck,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react'
import type { ResumeDocument } from '@/core/types/document'
import type { TemplateConfig } from '@/core/types/template'
import { TEMPLATES } from '@/templates/registry'
import { applyTemplateToMetadata } from '@/features/templates/templateApply'
import { useResumeStore } from '@/core/store/useResumeStore'
import { useAppStore } from '@/core/store/useAppStore'
import { PreviewThumb } from '@/components/preview/PreviewThumb'

interface TemplatePreviewModalProps {
  open: boolean
  template: TemplateConfig | null
  doc: ResumeDocument
  onClose: () => void
  onSelectTemplate: (tpl: TemplateConfig) => void
}

export function TemplatePreviewModal({
  open,
  template,
  doc,
  onClose,
  onSelectTemplate,
}: TemplatePreviewModalProps) {
  const applyTemplate = useResumeStore((s) => s.applyTemplate)
  const toast = useAppStore((s) => s.toast)
  const activeTemplateId = doc.metadata.template
  const [zoomScale, setZoomScale] = useState<number>(420)

  const currentIndex = useMemo(() => {
    if (!template) return -1
    return TEMPLATES.findIndex((t) => t.id === template.id)
  }, [template])

  const prevTemplate = currentIndex > 0 ? TEMPLATES[currentIndex - 1] : null
  const nextTemplate = currentIndex < TEMPLATES.length - 1 ? TEMPLATES[currentIndex + 1] : null

  // Keyboard navigation for cycling templates inside Big Modal
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && prevTemplate) {
        onSelectTemplate(prevTemplate)
      } else if (e.key === 'ArrowRight' && nextTemplate) {
        onSelectTemplate(nextTemplate)
      } else if (e.key === 'Enter' && template) {
        applyTemplate(template.defaults)
        toast(`Applied "${template.name}" template`, 'success')
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, prevTemplate, nextTemplate, onSelectTemplate, template, applyTemplate, toast, onClose])

  const previewDoc = useMemo<ResumeDocument | null>(() => {
    if (!template) return null
    return {
      ...doc,
      metadata: applyTemplateToMetadata(doc.metadata, template.defaults, doc.content),
    }
  }, [doc, template])

  if (!template || !previewDoc) return null

  const isCurrentActive = activeTemplateId === template.id

  const handleApply = () => {
    applyTemplate(template.defaults)
    toast(`Applied "${template.name}" template`, 'success')
    onClose()
  }

  const cols = template.defaults.layout.columns ?? 1
  const hasSidebar = cols === 2
  const sidebarSide = template.defaults.layout.sidebar ?? 'left'
  const fontBody = template.defaults.typography.fontFamily ?? 'Inter'
  const fontHeading = template.defaults.typography.headingFamily ?? fontBody
  const themeColors = template.defaults.theme

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={980}
      centered
      destroyOnHidden={false}
      className="template-preview-big-modal"
      styles={{
        content: {
          padding: 0,
          borderRadius: '16px',
          overflow: 'hidden',
          backgroundColor: 'var(--surface, #ffffff)',
        },
        body: {
          padding: 0,
        },
      }}
    >
      <div className="flex flex-col md:flex-row h-[85vh] max-h-[740px] overflow-hidden">
        {/* Left Column: Big Template Live Preview Canvas */}
        <div className="relative flex-1 bg-slate-900/95 dark:bg-slate-950 p-6 flex flex-col items-center justify-center overflow-auto min-h-[380px] select-none">
          {/* Previous / Next Floating Navigation Buttons */}
          <div className="absolute left-3 top-1/2 -translate-y-1/2 z-10">
            <Tooltip title={prevTemplate ? `Previous: ${prevTemplate.name} (←)` : 'First template'}>
              <Button
                shape="circle"
                size="large"
                disabled={!prevTemplate}
                icon={<ChevronLeft className="h-5 w-5" />}
                onClick={() => prevTemplate && onSelectTemplate(prevTemplate)}
                className="bg-white/90 text-slate-800 border-none shadow-lg hover:bg-white disabled:opacity-30 cursor-pointer"
              />
            </Tooltip>
          </div>

          <div className="absolute right-3 top-1/2 -translate-y-1/2 z-10">
            <Tooltip title={nextTemplate ? `Next: ${nextTemplate.name} (→)` : 'Last template'}>
              <Button
                shape="circle"
                size="large"
                disabled={!nextTemplate}
                icon={<ChevronRight className="h-5 w-5" />}
                onClick={() => nextTemplate && onSelectTemplate(nextTemplate)}
                className="bg-white/90 text-slate-800 border-none shadow-lg hover:bg-white disabled:opacity-30 cursor-pointer"
              />
            </Tooltip>
          </div>

          {/* Zoom Toolbar */}
          <div className="absolute top-3 left-4 flex items-center gap-1.5 bg-slate-800/80 backdrop-blur-xs p-1 rounded-lg border border-slate-700/60 z-10">
            <button
              type="button"
              onClick={() => setZoomScale((s) => Math.max(320, s - 50))}
              className="p-1 text-slate-300 hover:text-white transition cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono text-slate-300 px-1">
              {Math.round((zoomScale / 420) * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoomScale((s) => Math.min(560, s + 50))}
              className="p-1 text-slate-300 hover:text-white transition cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomScale(420)}
              className="p-1 text-slate-400 hover:text-white transition cursor-pointer border-l border-slate-700 pl-1.5"
              title="Reset zoom"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>

          {/* Large Resume Rendering Canvas */}
          <div className="my-auto shadow-2xl rounded-sm overflow-hidden bg-white border border-slate-700/50 transition-all">
            <PreviewThumb doc={previewDoc} width={zoomScale} disableResize />
          </div>

          {/* Quick Counter & Keyboard Hint */}
          <div className="absolute bottom-3 left-4 flex items-center gap-3 text-[11px] text-slate-400 font-mono">
            <span>{currentIndex + 1} / {TEMPLATES.length}</span>
            <span className="text-[10px] text-slate-500 hidden sm:inline">Use ← / → keys to navigate, Enter to apply</span>
          </div>
        </div>

        {/* Right Column: Template Spec & Customization Overview */}
        <div className="w-full md:w-[380px] shrink-0 border-l border-border bg-surface p-6 flex flex-col justify-between overflow-y-auto">
          <div className="space-y-5">
            {/* Template Header */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-foreground">{template.name}</h2>
                {isCurrentActive ? (
                  <Tag color="blue" className="m-0 font-semibold flex items-center gap-1 py-0.5 px-2">
                    <Check className="h-3.5 w-3.5" /> Active
                  </Tag>
                ) : template.atsSafe ? (
                  <Tag color="success" className="m-0 font-medium flex items-center gap-1 py-0.5 px-2">
                    <ShieldCheck className="h-3.5 w-3.5" /> ATS Safe
                  </Tag>
                ) : null}
              </div>

              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {template.description}
              </p>
            </div>

            <Divider className="my-3" />

            {/* Template Characteristics / Specs */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-primary" /> Design Features
              </h3>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {/* Layout Spec */}
                <div className="rounded-lg border border-border/80 bg-muted/30 p-2.5">
                  <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
                    <LayoutGrid className="h-3.5 w-3.5 text-primary" />
                    <span className="font-semibold text-[11px]">Layout</span>
                  </div>
                  <p className="font-medium text-foreground">
                    {hasSidebar ? `2-Column (${sidebarSide})` : '1-Column Full Width'}
                  </p>
                </div>

                {/* Typography Spec */}
                <div className="rounded-lg border border-border/80 bg-muted/30 p-2.5">
                  <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
                    <Type className="h-3.5 w-3.5 text-primary" />
                    <span className="font-semibold text-[11px]">Typography</span>
                  </div>
                  <p className="font-medium text-foreground truncate" title={`${fontHeading} / ${fontBody}`}>
                    {fontHeading}
                  </p>
                </div>
              </div>

              {/* Theme Colors Palette */}
              <div className="rounded-lg border border-border/80 bg-muted/30 p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-[11px] text-muted-foreground">
                    <Palette className="h-3.5 w-3.5 text-primary" /> Color Palette
                  </span>
                  <span className="text-[10px] text-muted-foreground uppercase font-mono">
                    {themeColors.primary}
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-5 w-5 rounded-full border border-border/80 shadow-2xs"
                      style={{ backgroundColor: themeColors.primary }}
                      title={`Primary: ${themeColors.primary}`}
                    />
                    <span
                      className="h-5 w-5 rounded-full border border-border/80 shadow-2xs"
                      style={{ backgroundColor: themeColors.text }}
                      title={`Text: ${themeColors.text}`}
                    />
                    {themeColors.sidebar && (
                      <span
                        className="h-5 w-5 rounded-full border border-border/80 shadow-2xs"
                        style={{ backgroundColor: themeColors.sidebar }}
                        title={`Sidebar: ${themeColors.sidebar}`}
                      />
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground italic">
                    {themeColors.background ? 'Dark Theme' : 'Light Canvas'}
                  </span>
                </div>
              </div>

              {/* Tags list */}
              <div className="flex flex-wrap gap-1 pt-1">
                {template.tags.map((tag) => (
                  <Tag key={tag} className="m-0 text-[10px] font-medium uppercase tracking-wider">
                    {tag}
                  </Tag>
                ))}
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-4 border-t border-border mt-4 space-y-2">
            <Button
              type="primary"
              size="large"
              block
              onClick={handleApply}
              icon={isCurrentActive ? <Check className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
              className="font-semibold shadow-xs cursor-pointer"
            >
              {isCurrentActive ? 'Template Currently Active' : `Use "${template.name}" Template`}
            </Button>
            <Button block onClick={onClose} className="text-xs cursor-pointer">
              Close Preview
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
