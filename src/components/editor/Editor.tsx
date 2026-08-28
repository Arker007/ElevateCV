import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Eye } from 'lucide-react'
import { cn } from '@/shared/utils'
import type { ResumeDocument } from '@/core/types/document'
import { useEditorTab, useEditorPreviewSettings, useResumeHistory, useAppToasts } from '@/hooks'
import { EditorTopBar } from './EditorTopBar'
import { EditorTour } from './EditorTour'
import { CommandPalette } from './CommandPalette'
import { ShareDialog } from './ShareDialog'
import { LeftRail } from './LeftRail'
import { ContentPanel } from './panels/ContentPanel'
import { DesignPanel } from './panels/DesignPanel'
import { AtsPanel } from './panels/AtsPanel'
import { TemplateGallery } from './TemplateGallery'
import { ResumePreview } from '@/components/preview/ResumePreview'

const PANEL_TITLES: Record<string, string> = {
  content: 'Content',
  design: 'Design',
  templates: 'Templates',
  ats: 'ATS & Tailoring',
}

export function Editor({ doc }: { doc: ResumeDocument }) {
  const { leftTab, leftOpen, setLeftTab, setLeftOpen } = useEditorTab()
  const { setPreviewExact, setAtsView } = useEditorPreviewSettings()
  const { undo, redo } = useResumeHistory()
  const { toast } = useAppToasts()

  // Global undo/redo shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (!mod) return
      // Let editable fields (inputs, textareas, TipTap) handle their own undo.
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.closest('.ProseMirror'))) return
      if (e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      } else if (e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo])

  // Set default view mode to Preview when opening a resume
  useEffect(() => {
    try {
      if (sessionStorage.getItem('elevatecv:pick-design') === doc.id) {
        sessionStorage.removeItem('elevatecv:pick-design')
        setLeftTab('templates')
        setLeftOpen(true)
        setPreviewExact(false)
        toast('Start by picking a design — hover any card for a full-size preview. Your content will flow into whichever you choose.', 'info')
        return
      }
    } catch {
      /* private mode */
    }
    setPreviewExact(true)
    setAtsView(false)
    setLeftOpen(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id])

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <EditorTopBar doc={doc} />
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <LeftRail />
        <AnimatePresence initial={false}>
          {leftOpen && (
            <motion.aside
              key="panel"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              // Mobile: full-width, fills the height (canvas is hidden). Desktop: a
              // fixed 392px column beside the canvas.
              data-tour="panel"
              className={cn(
                'order-1 flex min-h-0 w-full flex-1 flex-col overflow-hidden border-border bg-surface md:order-none md:flex-none md:border-r transition-[width] duration-300 ease-in-out',
                leftTab === 'design'
                  ? 'md:w-[500px] lg:w-[540px] xl:w-[580px]'
                  : 'md:w-[392px] lg:w-[410px]'
              )}
            >
              <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
                <h2 className="text-sm font-semibold">{PANEL_TITLES[leftTab]}</h2>
              </div>
              <div className="panel-scroll w-full flex-1 p-4 relative">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={leftTab}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15 }}
                    className="w-full h-full"
                  >
                    {leftTab === 'content' && <ContentPanel doc={doc} />}
                    {leftTab === 'design' && <DesignPanel doc={doc} />}
                    {leftTab === 'templates' && <TemplateGallery doc={doc} />}
                    {leftTab === 'ats' && <AtsPanel doc={doc} />}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
        <div data-tour="canvas" className={`order-2 min-h-0 min-w-0 flex-1 md:order-none ${leftOpen ? 'hidden md:block' : ''}`}>
          <ResumePreview doc={doc} />
        </div>
      </div>
      <EditorTour />
      <CommandPalette doc={doc} />
      <ShareDialog doc={doc} />
    </div>
  )
}
