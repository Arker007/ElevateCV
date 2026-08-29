import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { cn } from '@/shared/utils'
import { SortableBlockCard } from './BlockCards'
import { LayoutBlock, LayoutModeType } from './types'

export function DroppableSectionColumn({
  id,
  title,
  items,
  mode,
  activeId,
  activeOverId,
  onRemove,
}: {
  id: string
  title: string
  items: LayoutBlock[]
  mode: LayoutModeType
  activeId: string | null
  activeOverId: string | null
  onRemove?: (id: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id })

  const bottomDropId = `bottom-drop:${id}`
  const { setNodeRef: setBottomDropRef, isOver: isBottomOver } = useDroppable({
    id: bottomDropId,
  })

  const isCurrentTargetColumn =
    isOver ||
    isBottomOver ||
    activeOverId === bottomDropId ||
    (activeOverId?.startsWith('col:') && activeOverId === id) ||
    items.some((b) => b.id === activeOverId)

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'rounded-xl border p-2.5 transition-all duration-150 flex flex-col',
        isOver || isBottomOver
          ? 'border-primary bg-primary/10 ring-2 ring-primary/30 shadow-sm'
          : isCurrentTargetColumn && activeId
          ? 'border-primary/50 bg-primary/5'
          : 'border-border/70 bg-surface/50'
      )}
    >
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/50 px-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full transition-colors',
              isOver || isBottomOver ? 'bg-primary scale-125' : 'bg-primary/70'
            )}
          />
          {title}
        </span>
        <span className="text-[10px] font-medium text-muted-foreground/70">
          {items.length} {items.length === 1 ? 'section' : 'sections'}
        </span>
      </div>

      <SortableContext items={items.map((b) => b.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col gap-2 min-h-[48px] relative">
          {items.map((block) => {
            const isDropTarget = activeId && activeOverId === block.id && activeId !== block.id
            return (
              <div key={block.id} className="relative">
                {isDropTarget && (
                  <div className="mb-2 h-11 border-2 border-dashed border-primary/80 bg-primary/10 rounded-xl flex items-center justify-center gap-1.5 text-xs text-primary font-medium animate-in fade-in zoom-in-95 duration-150 shadow-inner">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary animate-ping" />
                    <span>Drop here</span>
                  </div>
                )}

                <SortableBlockCard
                  block={block}
                  mode={mode}
                  isOverTarget={isDropTarget}
                  onRemove={onRemove ? () => onRemove(block.id) : undefined}
                />
              </div>
            )
          })}

          {items.length > 0 && (
            <div
              ref={setBottomDropRef}
              className={cn(
                'rounded-lg border-2 border-dashed transition-all duration-200 flex items-center justify-center text-[11px] font-medium mt-1',
                isBottomOver || activeOverId === bottomDropId
                  ? 'h-11 border-primary bg-primary/10 text-primary shadow-inner'
                  : activeId
                  ? 'h-8 border-border/70 text-muted-foreground/60 hover:border-primary/50 hover:bg-primary/5'
                  : 'h-6 border-transparent text-transparent hover:border-border/40'
              )}
            >
              {isBottomOver || activeOverId === bottomDropId ? (
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary animate-ping" />
                  Drop at bottom
                </span>
              ) : activeId ? (
                <span>+ Drop at bottom</span>
              ) : null}
            </div>
          )}

          {items.length === 0 && (
            <div
              ref={setBottomDropRef}
              className={cn(
                'h-16 border-2 border-dashed rounded-lg flex flex-col items-center justify-center text-xs transition-all gap-1 font-medium',
                isOver || isBottomOver
                  ? 'border-primary bg-primary/10 text-primary scale-[1.01]'
                  : 'border-border/60 text-muted-foreground/60'
              )}
            >
              <span>{isOver || isBottomOver ? 'Drop section here' : 'Empty column'}</span>
              <span className="text-[10px] text-muted-foreground/50">Drag a section to move here</span>
            </div>
          )}
        </div>
      </SortableContext>
    </div>
  )
}

export function EmptyDashedSlot({
  id,
  activeId,
  activeOverId,
}: {
  id: string
  activeId: string | null
  activeOverId: string | null
}) {
  const { setNodeRef, isOver } = useDroppable({ id })

  const isCurrentOver = isOver || activeOverId === id

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'border-2 border-dashed rounded-xl h-11 flex items-center justify-center transition-all duration-150',
        isCurrentOver
          ? 'border-primary bg-primary/10 text-primary ring-2 ring-primary/30 scale-[1.01]'
          : activeId
          ? 'border-slate-300 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-900/40 text-muted-foreground/60 hover:border-primary/60 hover:bg-primary/5'
          : 'border-slate-300/80 dark:border-slate-700/70 bg-slate-100/50 dark:bg-slate-900/30 text-muted-foreground/40'
      )}
    >
      {isCurrentOver ? (
        <span className="text-xs font-semibold text-primary flex items-center gap-1.5 animate-in fade-in zoom-in-95">
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-ping" />
          Drop section here
        </span>
      ) : activeId ? (
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          + Drop slot
        </span>
      ) : null}
    </div>
  )
}
