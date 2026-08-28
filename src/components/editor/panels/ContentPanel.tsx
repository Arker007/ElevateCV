import { useState } from 'react'
import { ChevronDown, UserRound, Sparkles } from 'lucide-react'
import { Tag } from 'antd'
import type { ResumeDocument } from '@/core/types/document'
import { cn } from '@/shared/utils'
import { BasicsEditor } from '../BasicsEditor'
import { SectionsOrganizer } from '../SectionsOrganizer'

export function ContentPanel({ doc }: { doc: ResumeDocument }) {
  const [openBasics, setOpenBasics] = useState(true)
  const b = doc.content.basics

  const hasPersonalDetails = !!(b.name || b.email || b.phone)

  return (
    <div className="space-y-4">
      {/* Personal Details Accordion Card */}
      <div
        className={cn(
          'rounded-xl border bg-surface transition-all duration-150',
          openBasics
            ? 'border-primary/40 shadow-xs ring-1 ring-primary/20'
            : 'border-border hover:border-border/80'
        )}
      >
        <button
          type="button"
          className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left cursor-pointer"
          onClick={() => setOpenBasics((o) => !o)}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center justify-center w-6 h-6 rounded-md bg-primary/10 text-primary shrink-0">
              <UserRound className="h-3.5 w-3.5" />
            </div>
            <span className="text-xs font-bold text-foreground truncate">
              Personal &amp; Contact Details
            </span>
          </div>

          <div className="flex items-center gap-2">
            {hasPersonalDetails ? (
              <Tag color="blue" className="m-0 border-none text-[10px] px-1.5 py-0 font-medium">
                {b.name ? b.name.split(' ')[0] : 'Configured'}
              </Tag>
            ) : (
              <Tag className="m-0 border-none bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] px-1.5 py-0 font-medium">
                Incomplete
              </Tag>
            )}
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 text-muted-foreground transition-transform',
                openBasics && 'rotate-180'
              )}
            />
          </div>
        </button>

        {openBasics && (
          <div className="border-t border-border/80 p-3.5 bg-surface/50">
            <BasicsEditor doc={doc} onDone={() => setOpenBasics(false)} />
          </div>
        )}
      </div>

      {/* Sections Manager */}
      <SectionsOrganizer doc={doc} />
    </div>
  )
}
