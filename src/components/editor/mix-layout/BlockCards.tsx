import { GripVertical, Scissors, User, AlignLeft, Trash2 } from 'lucide-react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { cn } from '@/shared/utils'
import { sectionIconFor } from '@/components/icons/sectionIcons'
import { LayoutBlock, LayoutModeType, TargetColumnType } from './types'

export function SortableBlockCard({
  block,
  mode,
  isOverTarget,
  onRemove,
  onToggleColumn,
}: {
  block: LayoutBlock
  mode: LayoutModeType
  isOverTarget?: boolean
  onRemove?: () => void
  onToggleColumn?: (col: TargetColumnType) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div ref={setNodeRef} style={style}>
      <BlockCardUI
        block={block}
        mode={mode}
        isDragging={isDragging}
        isOverTarget={isOverTarget}
        handle={{ attributes, listeners }}
        onRemove={onRemove}
        onToggleColumn={onToggleColumn}
      />
    </div>
  )
}

export function BlockCardUI({
  block,
  mode,
  isDragging,
  isOverTarget,
  handle,
  onRemove,
  onToggleColumn,
}: {
  block: LayoutBlock
  mode: LayoutModeType
  isDragging?: boolean
  isOverTarget?: boolean
  handle?: { attributes: Record<string, unknown>; listeners: Record<string, unknown> | undefined }
  onRemove?: () => void
  onToggleColumn?: (col: TargetColumnType) => void
}) {
  const isPageBreak = block.type === 'PAGE_BREAK'
  const isHeader = block.type === 'HEADER' || block.id === 'header'

  if (isHeader) {
    return (
      <div
        className={cn(
          'rounded-xl border bg-slate-100/80 dark:bg-slate-900/60 p-3 transition-all flex items-center justify-between shadow-2xs min-h-[52px]',
          isOverTarget
            ? 'border-primary ring-2 ring-primary/40 bg-primary/5'
            : 'border-slate-200/80 dark:border-slate-800',
          isDragging && 'opacity-40 ring-2 ring-primary border-primary'
        )}
      >
        <div
          className="flex items-center gap-2 flex-1 cursor-grab active:cursor-grabbing"
          {...(handle?.attributes || {})}
          {...(handle?.listeners || {})}
        >
          <GripVertical className="h-4 w-4 text-muted-foreground/60" />
          <User className="h-4 w-4 text-slate-700 dark:text-slate-300 shrink-0" />
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Personal Details
          </span>
        </div>
      </div>
    )
  }

  const Icon = isPageBreak ? Scissors : sectionIconFor(block.id)

  return (
    <div
      className={cn(
        'group relative rounded-xl border bg-slate-100/60 dark:bg-slate-900/40 p-2.5 transition-all flex items-center justify-between gap-2 shadow-2xs h-full min-h-[44px]',
        isPageBreak
          ? 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/40'
          : 'border-border/80',
        isOverTarget && 'border-primary ring-2 ring-primary/40 bg-primary/5',
        isDragging && 'opacity-40 ring-2 ring-primary border-primary'
      )}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <button
          type="button"
          className="cursor-grab text-muted-foreground/60 hover:text-foreground active:cursor-grabbing p-0.5 shrink-0"
          {...(handle?.attributes || {})}
          {...(handle?.listeners || {})}
          aria-label="Drag section"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <Icon className={cn('h-4 w-4 shrink-0', isPageBreak ? 'text-amber-600' : 'text-slate-600 dark:text-slate-300')} />

        <span className={cn('text-xs font-semibold truncate', isPageBreak && 'text-slate-700 dark:text-slate-300 font-mono')}>
          {block.title}
        </span>
      </div>

      {isPageBreak && onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="p-1 text-muted-foreground/60 hover:text-danger rounded transition-colors shrink-0 cursor-pointer"
          title="Remove page break"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}

export function HeaderCardUI({
  block,
  isOverTarget,
}: {
  block: LayoutBlock
  isOverTarget?: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: 'header',
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div ref={setNodeRef} style={style} className="w-full mb-1">
      <div
        className={cn(
          'rounded-2xl border bg-slate-100/90 dark:bg-slate-800/80 p-4 transition-all flex flex-col items-center justify-center text-center shadow-2xs gap-1 cursor-grab active:cursor-grabbing',
          isOverTarget
            ? 'border-primary ring-2 ring-primary/40 bg-primary/5'
            : 'border-slate-200/80 dark:border-slate-700/60',
          isDragging && 'opacity-40 ring-2 ring-primary border-primary'
        )}
        {...attributes}
        {...listeners}
      >
        <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
          <User className="h-5 w-5" />
          <AlignLeft className="h-4 w-4 opacity-60" />
        </div>
        <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
          Personal Details
        </span>
      </div>
    </div>
  )
}
