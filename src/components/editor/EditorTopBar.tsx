import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import {
  Button,
  Tooltip,
  Dropdown,
  Segmented,
  Tag,
  Input,
  Space,
  type MenuProps,
} from 'antd'
import {
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize,
  Download,
  FileJson,
  FileDown,
  FileText,
  Check,
  Cloud,
  ChevronDown,
  HelpCircle,
  ScanText,
  Eye,
  Pencil,
  Command,
  Share2,
  MoreVertical,
  Moon,
  Sun,
} from 'lucide-react'
import type { ResumeDocument } from '@/core/types/document'
import { useResumeDoc, useResumeUpdaters, useResumeHistory, useEditorTab, useEditorZoom, useEditorPreviewSettings, useEditorExportState, useAppSettings } from '@/hooks'
import { exportResumePdf } from '@/features/export/pdf/export'
import { ExportDialog, type ExportFormat } from './ExportDialog'
import { Logo } from '@/shared/ui/Logo'
import { ThemeToggle } from '@/shared/ui/ThemeToggle'

export function EditorTopBar({ doc }: { doc: ResumeDocument }) {
  const { doc: resumeDoc, dirty } = useResumeDoc()
  const { setTitle } = useResumeUpdaters()
  const { zoom, autoFit, zoomIn, zoomOut, setAutoFit } = useEditorZoom()
  const { atsView, setAtsView, previewExact, setPreviewExact } = useEditorPreviewSettings()
  const { pdfExporting, setPdfExporting } = useEditorExportState()
  const { setLeftOpen } = useEditorTab()
  const { past, future, undo, redo } = useResumeHistory()

  const [exportOpen, setExportOpen] = useState(false)

  useEffect(() => {
    const onOpen = () => setExportOpen(true)
    window.addEventListener('elevatecv:open-export', onOpen)
    return () => window.removeEventListener('elevatecv:open-export', onOpen)
  }, [])

  const [exportFmt, setExportFmt] = useState<ExportFormat | null>(null)
  const { settings, updateSettings } = useAppSettings()
  const theme = settings.theme
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches)

  const chooseExport = (fmt: ExportFormat) => {
    setExportOpen(false)
    setExportFmt(fmt)
  }

  const exportPdf = async () => {
    if (pdfExporting) return
    setPdfExporting(true)
    try {
      await exportResumePdf(resumeDoc ?? doc)
    } finally {
      setPdfExporting(false)
      setExportOpen(false)
    }
  }

  const currentMode = atsView ? 'ats' : previewExact ? 'preview' : 'edit'

  const exportMenuItems: MenuProps['items'] = [
    {
      key: 'pdf',
      label: (
        <div className="flex flex-col py-1">
          <span className="flex items-center gap-2 font-medium">
            <FileDown className="h-4 w-4 text-primary shrink-0" />
            {pdfExporting ? 'Generating PDF...' : 'Download PDF'}
          </span>
          <span className="text-[11px] text-muted-foreground font-normal pl-6">
            Crisp, selectable, ATS-exact PDF generated in-app
          </span>
        </div>
      ),
      disabled: pdfExporting,
      onClick: exportPdf,
    },
    {
      type: 'divider',
    },
    {
      key: 'docx',
      label: (
        <div className="flex flex-col py-1">
          <span className="flex items-center gap-2 font-medium">
            <FileText className="h-4 w-4 text-primary shrink-0" />
            Download Word (.docx)
          </span>
          <span className="text-[11px] text-muted-foreground font-normal pl-6">
            Editable Word document matching your layout
          </span>
        </div>
      ),
      onClick: () => chooseExport('docx'),
    },
    {
      key: 'json',
      label: (
        <div className="flex flex-col py-1">
          <span className="flex items-center gap-2 font-medium">
            <FileJson className="h-4 w-4 text-primary shrink-0" />
            Export JSON Resume
          </span>
          <span className="text-[11px] text-muted-foreground font-normal pl-6">
            Portable JSON data for backup or re-import
          </span>
        </div>
      ),
      onClick: () => chooseExport('json'),
    },
  ]

  const mobileMenuItems: MenuProps['items'] = [
    {
      key: 'share',
      label: (
        <span className="flex items-center gap-2 text-xs">
          <Share2 className="h-3.5 w-3.5 text-primary" /> Share privately
        </span>
      ),
      onClick: () => window.dispatchEvent(new Event('elevatecv:open-share')),
    },
    {
      key: 'tour',
      label: (
        <span className="flex items-center gap-2 text-xs">
          <HelpCircle className="h-3.5 w-3.5 text-primary" /> Guided tour
        </span>
      ),
      onClick: () => window.dispatchEvent(new Event('elevatecv:open-tour')),
    },
    {
      key: 'theme',
      label: (
        <span className="flex items-center gap-2 text-xs">
          {isDark ? <Sun className="h-3.5 w-3.5 text-primary" /> : <Moon className="h-3.5 w-3.5 text-primary" />}
          {isDark ? 'Light mode' : 'Dark mode'}
        </span>
      ),
      onClick: () => updateSettings({ theme: isDark ? 'light' : 'dark' }),
    },
  ]

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-surface px-3">
      {/* Left section: Logo, title, save status */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <Logo compact />
        <div className="hidden h-5 w-px bg-border sm:block" />

        <Input
          value={doc.title}
          onChange={(e) => setTitle(e.target.value)}
          variant="borderless"
          aria-label="Resume title"
          className="w-28 sm:w-48 font-medium text-sm hover:bg-muted/50 focus:bg-background rounded-md transition-colors px-2 py-0.5"
        />

        <Tag
          variant="filled"
          color={dirty ? 'processing' : 'success'}
          icon={dirty ? <Cloud className="h-3 w-3 animate-pulse inline mr-1" /> : <Check className="h-3 w-3 inline mr-1" />}
          className="text-[11px] px-2 py-0.5 rounded-full flex items-center"
        >
          <span className="hidden sm:inline">{dirty ? 'Saving…' : 'Saved'}</span>
        </Tag>
      </div>

      {/* Right section: Undo/Redo, Zoom, Mode Segmented, Actions, Export */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Undo/Redo */}
        <Space size={2} className="hidden md:flex">
          <Tooltip title="Undo (Ctrl+Z)">
            <Button
              type="text"
              size="small"
              icon={<Undo2 className="h-4 w-4" />}
              disabled={past === 0}
              onClick={() => undo()}
            />
          </Tooltip>
          <Tooltip title="Redo (Ctrl+Shift+Z)">
            <Button
              type="text"
              size="small"
              icon={<Redo2 className="h-4 w-4" />}
              disabled={future === 0}
              onClick={() => redo()}
            />
          </Tooltip>
        </Space>

        <div className="hidden md:block h-4 w-px bg-border my-auto" />

        {/* Zoom Controls */}
        <div className="hidden md:flex items-center rounded-lg bg-muted/70 p-0.5">
          <Tooltip title="Zoom out">
            <Button
              type="text"
              size="small"
              className="h-7 w-7 p-0 flex items-center justify-center"
              icon={<ZoomOut className="h-3.5 w-3.5" />}
              onClick={zoomOut}
            />
          </Tooltip>
          <span className="w-12 text-center text-[11px] tabular-nums text-muted-foreground font-medium">
            {autoFit ? 'Fit' : `${Math.round(zoom * 100)}%`}
          </span>
          <Tooltip title="Zoom in">
            <Button
              type="text"
              size="small"
              className="h-7 w-7 p-0 flex items-center justify-center"
              icon={<ZoomIn className="h-3.5 w-3.5" />}
              onClick={zoomIn}
            />
          </Tooltip>
          <Tooltip title="Fit to screen width">
            <Button
              type="text"
              size="small"
              className={`h-7 w-7 p-0 flex items-center justify-center ${autoFit ? 'text-primary font-semibold' : ''}`}
              icon={<Maximize className="h-3.5 w-3.5" />}
              onClick={() => setAutoFit(!autoFit)}
            />
          </Tooltip>
        </div>

        <div className="hidden md:block h-4 w-px bg-border my-auto" />

        {/* Canvas View Mode Switcher via Ant Design Segmented */}
        <div data-tour="modes" className="flex items-center justify-center">
          <Segmented
            value={currentMode}
            onChange={(val) => {
              const mode = val as 'edit' | 'preview' | 'ats'
              setPreviewExact(mode === 'preview')
              setAtsView(mode === 'ats')
              setLeftOpen(true)
            }}
            options={[
              {
                value: 'edit',
                label: (
                  <div className="flex items-center justify-center gap-1.5 px-1 py-1 text-xs">
                    <Pencil className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:block font-medium leading-none">Edit</span>
                  </div>
                ),
              },
              {
                value: 'preview',
                label: (
                  <div className="flex items-center justify-center gap-1.5 px-1 py-1 text-xs">
                    <Eye className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:block font-medium leading-none">Preview</span>
                  </div>
                ),
              },
              {
                value: 'ats',
                label: (
                  <div className="flex items-center justify-center gap-1.5 px-1 py-1 text-xs">
                    <ScanText className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:block font-medium leading-none">ATS</span>
                  </div>
                ),
              },
            ]}
          />
        </div>

        {/* Quick action buttons */}
        <Space size={2} className="hidden sm:flex">
          <Tooltip title="Share privately">
            <Button
              type="text"
              data-tour="share"
              icon={<Share2 className="h-4 w-4" />}
              onClick={() => window.dispatchEvent(new Event('elevatecv:open-share'))}
            />
          </Tooltip>
          <Tooltip title="Command palette (Ctrl+K)">
            <Button
              type="text"
              data-tour="palette"
              icon={<Command className="h-4 w-4" />}
              onClick={() => window.dispatchEvent(new Event('elevatecv:open-palette'))}
            />
          </Tooltip>
          <Tooltip title="Quick tour">
            <Button
              type="text"
              className="hidden md:inline-flex"
              icon={<HelpCircle className="h-4 w-4" />}
              onClick={() => window.dispatchEvent(new Event('elevatecv:open-tour'))}
            />
          </Tooltip>
        </Space>

        {/* Export Button & Dropdown */}
        <Dropdown
          menu={{ items: exportMenuItems }}
          trigger={['click']}
          open={exportOpen}
          onOpenChange={setExportOpen}
          placement="bottomRight"
        >
          <Button
            type="primary"
            data-tour="export"
            icon={<Download className="h-4 w-4" />}
            loading={pdfExporting}
            className="flex items-center gap-1.5 font-medium shadow-xs"
          >
            <span className="hidden sm:inline">Export</span>
            <ChevronDown className="h-3 w-3 opacity-80" />
          </Button>
        </Dropdown>

        <div className="hidden md:flex items-center">
          <ThemeToggle />
        </div>

        {/* Mobile More Options Menu */}
        <div className="md:hidden">
          <Dropdown menu={{ items: mobileMenuItems }} trigger={['click']} placement="bottomRight">
            <Button type="text" icon={<MoreVertical className="h-4 w-4" />} />
          </Dropdown>
        </div>
      </div>

      {exportFmt && <ExportDialog fmt={exportFmt} doc={doc} onClose={() => setExportFmt(null)} />}
    </header>
  )
}
