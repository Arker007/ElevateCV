import { Scissors } from 'lucide-react'
import {
  DndContext,
  DragOverlay,
  closestCorners,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import type { ResumeDocument } from '@/core/types/document'
import {
  buildMixRows,
  DroppableSectionColumn,
  EmptyDashedSlot,
  BlockCardUI,
  SortableBlockCard,
  HeaderCardUI,
  ModeSelector,
  HeaderPositionSelector,
  ColumnWidthSlider,
} from './mix-layout'
import { useMixLayoutBuilder } from './useMixLayoutBuilder'

export function MixLayoutBuilder({ doc }: { doc: ResumeDocument }) {
  const {
    mode,
    headerPos,
    leftWidth,
    rightWidth,
    blocks,
    leftBlocks,
    rightBlocks,
    activeId,
    activeOverId,
    setActiveId,
    setActiveOverId,
    setMode,
    setHeaderPos,
    handleDragOver,
    handleDragEnd,
    addPageBreak,
    removeBlock,
    toggleBlockColumn,
    arrangeInPhotoLayout,
    updateMetadata,
  } = useMixLayoutBuilder(doc)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  return (
    <div className="space-y-6">
      <ModeSelector mode={mode} setMode={setMode} />

      {mode !== 'ONE_COLUMN' && (
        <HeaderPositionSelector headerPos={headerPos} setHeaderPos={setHeaderPos} />
      )}

      <div>
        <div className="flex items-center justify-between mb-2.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Change Section Layout
          </label>
          <button
            type="button"
            onClick={addPageBreak}
            className="text-[11px] text-primary hover:underline flex items-center gap-1 font-medium cursor-pointer"
          >
            <Scissors className="h-3 w-3" /> + Page break
          </button>
        </div>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={(e: DragStartEvent) => {
            setActiveId(String(e.active.id))
            setActiveOverId(String(e.active.id))
          }}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={() => {
            setActiveId(null)
            setActiveOverId(null)
          }}
        >
          {mode === 'ONE_COLUMN' ? (
            <DroppableSectionColumn
              id="col:left"
              title="1-Column Full Width"
              items={leftBlocks}
              mode={mode}
              activeId={activeId}
              activeOverId={activeOverId}
              onRemove={removeBlock}
            />
          ) : mode === 'TWO_COLUMN' ? (
            <div className="grid grid-cols-2 gap-3 w-full">
              <DroppableSectionColumn
                id="col:left"
                title="Left Column"
                items={leftBlocks}
                mode={mode}
                activeId={activeId}
                activeOverId={activeOverId}
                onRemove={removeBlock}
              />
              <DroppableSectionColumn
                id="col:right"
                title="Right Column"
                items={rightBlocks}
                mode={mode}
                activeId={activeId}
                activeOverId={activeOverId}
                onRemove={removeBlock}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-indigo-200/70 dark:border-indigo-900/50 bg-indigo-50/50 dark:bg-indigo-950/30 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                    <span className="h-2 w-2 rounded-full bg-indigo-600 animate-pulse" />
                    Mix Layout (1 & 2 Columns)
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5 max-w-[280px] sm:max-w-[360px]">
                    Drag and drop sections between 1-Column and 2-Column zones to customize your layout.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={arrangeInPhotoLayout}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition cursor-pointer self-start sm:self-auto hover:scale-[1.02] active:scale-[0.98]"
                >
                  Arrange in photo layout
                </button>
              </div>

              {/* MIX HYBRID MODE ROW PATTERN */}
              <div className="space-y-3">
                <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
                  <div className="flex flex-col gap-2.5">
                    {/* Header Block (Personal Details) */}
                    {blocks.find((b) => b.id === 'header') && (
                      <HeaderCardUI
                        block={blocks.find((b) => b.id === 'header')!}
                        isOverTarget={activeId ? activeOverId === 'header' : false}
                      />
                    )}

                    {/* Section Rows */}
                    {(() => {
                      const rows = buildMixRows(blocks)

                      return (
                        <>
                          {rows.map((row) => {
                            if (row.type === 'FULL' && row.fullBlock) {
                              const block = row.fullBlock
                              const isDropTarget =
                                activeId && activeOverId === block.id && activeId !== block.id
                              return (
                                <div key={row.id} className="w-full">
                                  {isDropTarget && (
                                    <div className="mb-2 h-11 border-2 border-dashed border-primary/80 bg-primary/10 rounded-xl flex items-center justify-center gap-1.5 text-xs text-primary font-medium animate-in fade-in zoom-in-95 duration-150">
                                      <span className="h-1.5 w-1.5 rounded-full bg-primary animate-ping" />
                                      <span>Drop here</span>
                                    </div>
                                  )}
                                  <SortableBlockCard
                                    block={block}
                                    mode={mode}
                                    isOverTarget={isDropTarget}
                                    onRemove={() => removeBlock(block.id)}
                                    onToggleColumn={(col) => toggleBlockColumn(block.id, col)}
                                  />
                                </div>
                              )
                            }

                            // SPLIT ROW (2 columns side by side)
                            const leftDropId = `slot:left:${row.rowIndex}`
                            const rightDropId = `slot:right:${row.rowIndex}`

                            return (
                              <div key={row.id} className="grid grid-cols-2 gap-2.5 w-full">
                                {/* Left Slot */}
                                <div className="w-full min-h-[44px]">
                                  {row.leftBlock ? (
                                    <SortableBlockCard
                                      block={row.leftBlock}
                                      mode={mode}
                                      isOverTarget={
                                        activeId ? activeOverId === row.leftBlock.id : false
                                      }
                                      onRemove={() => removeBlock(row.leftBlock!.id)}
                                      onToggleColumn={(col) => toggleBlockColumn(row.leftBlock!.id, col)}
                                    />
                                  ) : (
                                    <EmptyDashedSlot
                                      id={leftDropId}
                                      activeId={activeId}
                                      activeOverId={activeOverId}
                                    />
                                  )}
                                </div>

                                {/* Right Slot */}
                                <div className="w-full min-h-[44px]">
                                  {row.rightBlock ? (
                                    <SortableBlockCard
                                      block={row.rightBlock}
                                      mode={mode}
                                      isOverTarget={
                                        activeId ? activeOverId === row.rightBlock.id : false
                                      }
                                      onRemove={() => removeBlock(row.rightBlock!.id)}
                                      onToggleColumn={(col) => toggleBlockColumn(row.rightBlock!.id, col)}
                                    />
                                  ) : (
                                    <EmptyDashedSlot
                                      id={rightDropId}
                                      activeId={activeId}
                                      activeOverId={activeOverId}
                                    />
                                  )}
                                </div>
                              </div>
                            )
                          })}

                          {/* Empty Bottom 2-Column Slot Row */}
                          <div className="grid grid-cols-2 gap-2.5 w-full pt-1">
                            <EmptyDashedSlot
                              id="slot:left:bottom"
                              activeId={activeId}
                              activeOverId={activeOverId}
                            />
                            <EmptyDashedSlot
                              id="slot:right:bottom"
                              activeId={activeId}
                              activeOverId={activeOverId}
                            />
                          </div>
                        </>
                      )
                    })()}
                  </div>
                </SortableContext>
              </div>
            </div>
          )}

          <DragOverlay>
            {activeId ? (
              <div className="opacity-95 shadow-xl rounded-xl">
                {(() => {
                  const b = blocks.find((item) => item.id === activeId)
                  if (!b) return null
                  return (
                    <BlockCardUI
                      block={b}
                      mode={mode}
                      isDragging
                      onRemove={() => {}}
                    />
                  )
                })()}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      <ColumnWidthSlider
        mode={mode}
        leftWidth={leftWidth}
        rightWidth={rightWidth}
        onChange={(val) => {
          const nextRight = 100 - val
          updateMetadata((m) => {
            m.layout.leftWidthPercent = val
            m.layout.rightWidthPercent = nextRight
            m.layout.sidebarWidth = val / 100
          })
        }}
      />
    </div>
  )
}


