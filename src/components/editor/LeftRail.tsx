import { FileText, Palette, LayoutTemplate, Target, PanelLeftClose, PanelLeft, Eye } from 'lucide-react'
import { Tooltip } from 'antd'
import { useEditorTab, useEditorPreviewSettings } from '@/hooks'
import { cn } from '@/shared/utils'
import type { LeftTab } from '@/core/store/useEditorStore'

const TABS: { id: LeftTab; label: string; icon: typeof FileText }[] = [
  { id: 'content', label: 'Content', icon: FileText },
  { id: 'design', label: 'Design', icon: Palette },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'ats', label: 'ATS', icon: Target },
]

export function LeftRail() {
  const { leftTab, setLeftTab, leftOpen, toggleLeft, setLeftOpen } = useEditorTab()
  const { setAtsView, setPreviewExact } = useEditorPreviewSettings()

  return (
    <nav
      data-tour="nav"
      className={cn(
        'flex shrink-0 items-stretch justify-around border-border bg-surface/80 backdrop-blur-xs',
        'order-3 border-t md:order-none md:w-16 md:flex-col md:items-center md:justify-start md:gap-1.5 md:border-r md:border-t-0 md:py-3',
      )}
    >
      {TABS.map((t) => {
        const Icon = t.icon
        const active = leftOpen && leftTab === t.id
        return (
          <Tooltip key={t.id} title={t.label} placement="right">
            <button
              data-tour={t.id === 'templates' ? 'templates' : undefined}
              onClick={() => {
                setLeftTab(t.id)
                setLeftOpen(true)
                if (t.id === 'ats') {
                  setAtsView(true)
                } else {
                  setAtsView(false)
                  setPreviewExact(false)
                }
              }}
              className={cn(
                'flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-all md:h-14 md:w-14 md:flex-none md:rounded-xl md:py-0 cursor-pointer',
                active
                  ? 'text-primary bg-primary/10 font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground md:hover:bg-muted/70',
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{t.label}</span>
            </button>
          </Tooltip>
        )
      })}

      {/* Mobile-only: switch to preview canvas */}
      <button
        onClick={() => setLeftOpen(false)}
        className={cn(
          'flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-colors md:hidden',
          !leftOpen ? 'text-primary font-semibold' : 'text-muted-foreground hover:text-foreground',
        )}
      >
        <Eye className="h-5 w-5" />
        <span>Preview</span>
      </button>

      {/* Desktop-only: collapse/expand panel */}
      <Tooltip title={leftOpen ? 'Collapse panel' : 'Expand panel'} placement="right">
        <button
          onClick={toggleLeft}
          className="mt-auto hidden h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors md:flex cursor-pointer"
        >
          {leftOpen ? <PanelLeftClose className="h-5 w-5" /> : <PanelLeft className="h-5 w-5" />}
        </button>
      </Tooltip>
    </nav>
  )
}
