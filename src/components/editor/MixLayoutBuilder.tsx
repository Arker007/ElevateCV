import { useState, useMemo } from 'react'
import {
  GripVertical,
  Trash2,
  Scissors,
  User,
  AlignLeft,
  Maximize2,
} from 'lucide-react'
import {
  DndContext,
  DragOverlay,
  closestCorners,
  closestCenter,
  pointerWithin,
  rectIntersection,
  getFirstCollision,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
  type DragOverEvent,
  type CollisionDetection,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { ResumeDocument } from '@/core/types/document'
import { useResumeStore } from '@/core/store/useResumeStore'
import { cn, uid } from '@/shared/utils'
import { BODY_SECTION_KEYS, sectionLabel } from '@/core/sections'
import { sectionIconFor } from '@/components/icons/sectionIcons'
import { Slider } from '@/shared/ui'

export type LayoutModeType = 'ONE_COLUMN' | 'TWO_COLUMN' | 'MIX'
export type HeaderPositionType = 'TOP' | 'LEFT' | 'RIGHT'
export type TargetColumnType = 'LEFT' | 'RIGHT' | 'FULL'

export interface LayoutBlock {
  id: string
  type: 'SECTION' | 'PAGE_BREAK' | 'HEADER'
  title: string
  layoutSpan: 1 | 2
  targetColumn: TargetColumnType
  sectionKey?: string
}

function normalizeMode(raw: unknown): LayoutModeType {
  if (raw === 'mix' || raw === 'MIX') return 'MIX'
  if (raw === 2 || raw === 'TWO_COLUMN' || raw === 'two') return 'TWO_COLUMN'
  return 'ONE_COLUMN'
}

function normalizeHeaderPos(raw: unknown): HeaderPositionType {
  if (raw === 'LEFT' || raw === 'left') return 'LEFT'
  if (raw === 'RIGHT' || raw === 'right') return 'RIGHT'
  return 'TOP'
}

export function MixLayoutBuilder({ doc }: { doc: ResumeDocument }) {
  const updateMetadata = useResumeStore((s) => s.updateMetadata)
  const updateDoc = useResumeStore((s) => s.updateDoc)

  const layout = doc.metadata.layout
  const mode = normalizeMode(layout.columns)
  const headerPos = normalizeHeaderPos(layout.headerPosition)

  const leftWidth = layout.leftWidthPercent ?? Math.round((layout.sidebarWidth || 0.5) * 100)
  const rightWidth = layout.rightWidthPercent ?? (100 - leftWidth)

  // Compute canonical initial blocks list
  const blocks = useMemo<LayoutBlock[]>(() => {
    const mainKeys = layout.main || []
    const asideKeys = layout.aside || []
    const hiddenSet = new Set(layout.hidden || [])

    const isAsideLeft = layout.sidebar === 'left'

    if (layout.mixBlocks && layout.mixBlocks.length > 0) {
      return layout.mixBlocks.map((b) => {
        let col = (b.targetColumn || 'FULL') as TargetColumnType
        if (mode === 'TWO_COLUMN' && b.type === 'SECTION') {
          if (asideKeys.includes(b.id)) {
            col = isAsideLeft ? 'LEFT' : 'RIGHT'
          } else if (mainKeys.includes(b.id)) {
            col = isAsideLeft ? 'RIGHT' : 'LEFT'
          }
        } else if (mode === 'ONE_COLUMN') {
          col = 'FULL'
        }
        return {
          id: b.id,
          type: b.type as 'SECTION' | 'PAGE_BREAK' | 'HEADER',
          title: b.title || (b.id === 'header' ? 'Personal Details' : sectionLabel(b.id, doc)),
          layoutSpan: b.layoutSpan as 1 | 2,
          targetColumn: col,
          sectionKey: b.type === 'SECTION' ? b.id : undefined,
        }
      })
    }

    // Default block sequence if mixBlocks not yet populated
    const list: LayoutBlock[] = [
      {
        id: 'header',
        type: 'HEADER',
        title: 'Personal Details',
        layoutSpan: headerPos === 'TOP' ? 1 : 2,
        targetColumn: headerPos === 'TOP' ? 'FULL' : headerPos === 'LEFT' ? 'LEFT' : 'RIGHT',
      },
    ]

    // Combine all active sections
    const activeSections = [
      ...mainKeys.filter((k) => !hiddenSet.has(k)),
      ...asideKeys.filter((k) => !hiddenSet.has(k) && !mainKeys.includes(k)),
    ]

    // Fallback to body sections if empty
    const sectionList = activeSections.length > 0 ? activeSections : BODY_SECTION_KEYS.slice(0, 8)

    sectionList.forEach((key) => {
      const isAside = asideKeys.includes(key)
      list.push({
        id: key,
        type: 'SECTION',
        title: sectionLabel(key, doc),
        layoutSpan: mode === 'ONE_COLUMN' ? 1 : isAside ? 2 : 1,
        targetColumn: mode === 'ONE_COLUMN' ? 'FULL' : isAside ? (isAsideLeft ? 'LEFT' : 'RIGHT') : (isAsideLeft ? 'RIGHT' : 'LEFT'),
        sectionKey: key,
      })
    })

    // Add page breaks if present
    if (layout.pageBreaks && layout.pageBreaks.length > 0) {
      layout.pageBreaks.forEach((pbKey, i) => {
        list.push({
          id: `page-break-${i}`,
          type: 'PAGE_BREAK',
          title: 'Page break',
          layoutSpan: 1,
          targetColumn: 'FULL',
        })
      })
    } else {
      // Default sample page break block near end
      list.push({
        id: 'page-break-default',
        type: 'PAGE_BREAK',
        title: 'Page break',
        layoutSpan: 1,
        targetColumn: 'FULL',
      })
    }

    return list
  }, [layout.mixBlocks, layout.main, layout.aside, layout.hidden, layout.pageBreaks, mode, headerPos, doc])

  const [activeId, setActiveId] = useState<string | null>(null)
  const [activeOverId, setActiveOverId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  // Separate blocks by column for clean, non-jumping vertical sorting
  const leftBlocks = useMemo(
    () => blocks.filter((b) => b.targetColumn === 'LEFT' || (mode === 'ONE_COLUMN' && b.targetColumn === 'FULL')),
    [blocks, mode]
  )

  const rightBlocks = useMemo(
    () => blocks.filter((b) => b.targetColumn === 'RIGHT'),
    [blocks]
  )

  const fullBlocks = useMemo(
    () => blocks.filter((b) => b.targetColumn === 'FULL' && mode === 'MIX'),
    [blocks, mode]
  )

  // State mutators
  const saveBlocks = (nextBlocks: LayoutBlock[]) => {
    updateMetadata((m) => {
      m.layout.mixBlocks = nextBlocks.map((b) => ({
        id: b.id,
        type: b.type,
        title: b.title,
        layoutSpan: b.layoutSpan,
        targetColumn: b.targetColumn,
      }))

      // Sync legacy main/aside arrays for backwards compatibility
      const main: string[] = []
      const aside: string[] = []
      const breaks: string[] = []

      const isAsideLeft = m.layout.sidebar === 'left'

      nextBlocks.forEach((b) => {
        if (b.type === 'PAGE_BREAK') {
          breaks.push(b.id)
        } else if (b.type === 'SECTION') {
          if (b.targetColumn === 'RIGHT') {
            if (isAsideLeft) {
              main.push(b.id)
            } else {
              aside.push(b.id)
            }
          } else if (b.targetColumn === 'LEFT') {
            if (isAsideLeft) {
              aside.push(b.id)
            } else {
              main.push(b.id)
            }
          } else {
            main.push(b.id)
          }
        }
      })

      m.layout.main = main
      m.layout.aside = aside
      m.layout.pageBreaks = breaks
    })
  }

  const setMode = (newMode: LayoutModeType) => {
    updateMetadata((m) => {
      const oldModeVal = m.layout.columns
      const modeVal = newMode === 'MIX' ? 'mix' : newMode === 'TWO_COLUMN' ? 2 : 1
      m.layout.columns = modeVal

      const currentMain = m.layout.main || []
      const currentAside = m.layout.aside || []

      if (newMode === 'TWO_COLUMN') {
        const allActive = [...currentMain, ...currentAside]
        const half = Math.ceil(allActive.length / 2)
        const mainList = allActive.slice(0, half)
        const asideList = allActive.slice(half)

        m.layout.main = mainList
        m.layout.aside = asideList
        
        // Always reset 2-column width distribution to 50/50 on clicking 2 column
        m.layout.sidebarWidth = 0.5
        m.layout.leftWidthPercent = 50
        m.layout.rightWidthPercent = 50

        // If the main background is white, ensure the sidebar is also white to maintain a clean look
        if (oldModeVal === 1 && m.theme.background === '#ffffff') {
          m.theme.sidebar = '#ffffff'
          m.theme.sidebarText = m.theme.text
        }

        if (m.layout.mixBlocks && m.layout.mixBlocks.length > 0) {
          const isAsideLeft = m.layout.sidebar === 'left'
          m.layout.mixBlocks = m.layout.mixBlocks.map((b) => {
            if (b.type !== 'SECTION') return b
            return {
              ...b,
              targetColumn: asideList.includes(b.id) ? (isAsideLeft ? 'LEFT' : 'RIGHT') : (isAsideLeft ? 'RIGHT' : 'LEFT'),
            }
          })
        }
      } else if (newMode === 'MIX') {
        const list: LayoutBlock[] = [
          { id: 'header', type: 'HEADER', title: 'Personal Details', layoutSpan: 1, targetColumn: 'FULL' },
          { id: 'summary', type: 'SECTION', title: sectionLabel('summary', doc), layoutSpan: 1, targetColumn: 'FULL' },
          { id: 'skills', type: 'SECTION', title: sectionLabel('skills', doc) || 'Technical Skills', layoutSpan: 2, targetColumn: 'LEFT' },
          { id: 'interests', type: 'SECTION', title: sectionLabel('interests', doc) || 'Instruments', layoutSpan: 2, targetColumn: 'RIGHT' },
          { id: 'projects', type: 'SECTION', title: sectionLabel('projects', doc) || 'Academic Project', layoutSpan: 1, targetColumn: 'FULL' },
          { id: 'certifications', type: 'SECTION', title: sectionLabel('certifications', doc) || 'Certifications / ...', layoutSpan: 2, targetColumn: 'LEFT' },
          { id: 'custom', type: 'SECTION', title: 'Declaration', layoutSpan: 2, targetColumn: 'RIGHT' },
          { id: 'education', type: 'SECTION', title: sectionLabel('education', doc), layoutSpan: 1, targetColumn: 'FULL' },
          { id: 'languages', type: 'SECTION', title: sectionLabel('languages', doc), layoutSpan: 2, targetColumn: 'LEFT' },
          { id: 'work', type: 'SECTION', title: sectionLabel('work', doc) || 'Internship Exper...', layoutSpan: 2, targetColumn: 'RIGHT' },
          { id: 'page-break-default', type: 'PAGE_BREAK', title: 'Page break', layoutSpan: 1, targetColumn: 'FULL' },
        ]

        m.layout.mixBlocks = list
        m.layout.headerPosition = 'TOP'
        m.layout.sidebarWidth = 0.5
        m.layout.leftWidthPercent = 50
        m.layout.rightWidthPercent = 50
      } else {
        // ONE_COLUMN
        const combined = [...currentMain]
        currentAside.forEach((k) => {
          if (!combined.includes(k)) combined.push(k)
        })
        m.layout.main = combined
        m.layout.aside = []
        if (m.layout.mixBlocks && m.layout.mixBlocks.length > 0) {
          m.layout.mixBlocks = m.layout.mixBlocks.map((b) => ({
            ...b,
            targetColumn: 'FULL',
          }))
        }

        m.layout.sidebarWidth = 0.5
        m.layout.leftWidthPercent = 50
        m.layout.rightWidthPercent = 50
      }
    })
  }

  const setHeaderPos = (pos: HeaderPositionType) => {
    const nextTarget: TargetColumnType = pos === 'TOP' ? 'FULL' : pos === 'LEFT' ? 'LEFT' : 'RIGHT'
    const updated = blocks.map((b) => {
      if (b.id === 'header') {
        return {
          ...b,
          targetColumn: nextTarget,
          layoutSpan: (pos === 'TOP' ? 1 : 2) as 1 | 2,
        }
      }
      return b
    })
    updateMetadata((m) => {
      m.layout.headerPosition = pos
    })
    saveBlocks(updated)
  }

  const handleDragOver = (e: DragOverEvent) => {
    const { over } = e
    setActiveOverId(over ? String(over.id) : null)
  }

  const handleDragEnd = (e: DragEndEvent) => {
    setActiveId(null)
    setActiveOverId(null)
    const { active, over } = e
    if (!over) return

    const activeIdStr = String(active.id)
    const overIdStr = String(over.id)

    const activeBlock = blocks.find((b) => b.id === activeIdStr)
    if (!activeBlock) return

    // Find destination column
    let destColumn: TargetColumnType = activeBlock.targetColumn
    let isBottomDrop = false

    if (overIdStr.startsWith('slot:left')) {
      destColumn = 'LEFT'
    } else if (overIdStr.startsWith('slot:right')) {
      destColumn = 'RIGHT'
    } else if (overIdStr === 'col:left' || overIdStr === 'bottom-drop:col:left' || leftBlocks.some((b) => b.id === overIdStr)) {
      destColumn = mode === 'ONE_COLUMN' ? 'FULL' : 'LEFT'
      isBottomDrop = overIdStr === 'col:left' || overIdStr === 'bottom-drop:col:left'
    } else if (overIdStr === 'col:right' || overIdStr === 'bottom-drop:col:right' || rightBlocks.some((b) => b.id === overIdStr)) {
      destColumn = 'RIGHT'
      isBottomDrop = overIdStr === 'col:right' || overIdStr === 'bottom-drop:col:right'
    } else if (overIdStr === 'col:full' || overIdStr === 'bottom-drop:col:full' || fullBlocks.some((b) => b.id === overIdStr)) {
      destColumn = 'FULL'
      isBottomDrop = overIdStr === 'col:full' || overIdStr === 'bottom-drop:col:full'
    }

    const updatedActiveBlock: LayoutBlock = {
      ...activeBlock,
      targetColumn: destColumn,
      layoutSpan: (destColumn === 'FULL' ? 1 : 2) as 1 | 2,
    }

    const otherBlocks = blocks.filter((b) => b.id !== activeIdStr)
    let finalBlocks: LayoutBlock[] = []
    let placedCustom = false

    if (mode === 'MIX' && (overIdStr.startsWith('slot:left:') || overIdStr.startsWith('slot:right:'))) {
      // Reconstruct row layout on the remaining blocks to find where to place
      const sectionBlocks = otherBlocks.filter((b) => b.id !== 'header')
      const rows: Array<{
        id: string
        type: 'FULL' | 'SPLIT'
        fullBlock?: LayoutBlock
        leftBlock?: LayoutBlock
        rightBlock?: LayoutBlock
        rowIndex: number
      }> = []

      let i = 0
      let rIdx = 0
      while (i < sectionBlocks.length) {
        const b = sectionBlocks[i]
        if (b.targetColumn === 'FULL' || b.type === 'PAGE_BREAK') {
          rows.push({
            id: `row-${b.id}`,
            type: 'FULL',
            fullBlock: b,
            rowIndex: rIdx++,
          })
          i++
        } else if (b.targetColumn === 'LEFT') {
          const leftBlock = b
          let rightBlock: LayoutBlock | undefined = undefined
          if (
            i + 1 < sectionBlocks.length &&
            sectionBlocks[i + 1].targetColumn === 'RIGHT'
          ) {
            rightBlock = sectionBlocks[i + 1]
            i += 2
          } else {
            i += 1
          }
          rows.push({
            id: `row-split-${leftBlock.id}-${rightBlock?.id || 'empty'}`,
            type: 'SPLIT',
            leftBlock,
            rightBlock,
            rowIndex: rIdx++,
          })
        } else {
          const rightBlock = b
          rows.push({
            id: `row-split-empty-${rightBlock.id}`,
            type: 'SPLIT',
            leftBlock: undefined,
            rightBlock,
            rowIndex: rIdx++,
          })
          i++
        }
      }

      if (overIdStr.startsWith('slot:left:')) {
        const indexStr = overIdStr.substring('slot:left:'.length)
        if (indexStr !== 'bottom') {
          const targetRowIndex = parseInt(indexStr, 10)
          const row = rows.find((r) => r.rowIndex === targetRowIndex)
          if (row) {
            const targetBlock = row.rightBlock || row.leftBlock || row.fullBlock
            if (targetBlock) {
              const idx = otherBlocks.findIndex((b) => b.id === targetBlock.id)
              if (idx >= 0) {
                finalBlocks = [
                  ...otherBlocks.slice(0, idx),
                  updatedActiveBlock,
                  ...otherBlocks.slice(idx),
                ]
                placedCustom = true
              }
            }
          }
        }
      } else if (overIdStr.startsWith('slot:right:')) {
        const indexStr = overIdStr.substring('slot:right:'.length)
        if (indexStr !== 'bottom') {
          const targetRowIndex = parseInt(indexStr, 10)
          const row = rows.find((r) => r.rowIndex === targetRowIndex)
          if (row) {
            const targetBlock = row.leftBlock || row.rightBlock || row.fullBlock
            if (targetBlock) {
              const idx = otherBlocks.findIndex((b) => b.id === targetBlock.id)
              if (idx >= 0) {
                finalBlocks = [
                  ...otherBlocks.slice(0, idx + 1),
                  updatedActiveBlock,
                  ...otherBlocks.slice(idx + 1),
                ]
                placedCustom = true
              }
            }
          }
        }
      }
    }

    if (!placedCustom) {
      if (isBottomDrop || overIdStr.endsWith(':bottom')) {
        // Placed at the end of this column's group
        // Find the last item in this column in otherBlocks
        const lastIndexInCol = otherBlocks.map((b, idx) => ({ b, idx })).filter(item => {
          if (destColumn === 'FULL') return item.b.targetColumn === 'FULL'
          if (destColumn === 'LEFT') return item.b.targetColumn === 'LEFT' || (mode === 'ONE_COLUMN' && item.b.targetColumn === 'FULL')
          return item.b.targetColumn === 'RIGHT'
        }).pop()

        if (lastIndexInCol !== undefined) {
          finalBlocks = [
            ...otherBlocks.slice(0, lastIndexInCol.idx + 1),
            updatedActiveBlock,
            ...otherBlocks.slice(lastIndexInCol.idx + 1),
          ]
        } else {
          finalBlocks = [...otherBlocks, updatedActiveBlock]
        }
      } else {
        const overIndexInOther = otherBlocks.findIndex((b) => b.id === overIdStr)
        if (overIndexInOther >= 0) {
          finalBlocks = [
            ...otherBlocks.slice(0, overIndexInOther),
            updatedActiveBlock,
            ...otherBlocks.slice(overIndexInOther),
          ]
        } else {
          finalBlocks = [...otherBlocks, updatedActiveBlock]
        }
      }
    }

    saveBlocks(finalBlocks)
  }

  const addPageBreak = () => {
    const newBreak: LayoutBlock = {
      id: `page-break-${uid().slice(0, 5)}`,
      type: 'PAGE_BREAK',
      title: 'Page break',
      layoutSpan: 1,
      targetColumn: 'FULL',
    }
    saveBlocks([...blocks, newBreak])
  }

  const removeBlock = (id: string) => {
    if (id === 'header') return
    const next = blocks.filter((b) => b.id !== id)
    saveBlocks(next)
  }

  const toggleBlockColumn = (blockId: string, col: TargetColumnType) => {
    const next = blocks.map((b) => {
      if (b.id === blockId) {
        return { ...b, targetColumn: col }
      }
      return b
    })
    saveBlocks(next)
  }

 const arrangeInPhotoLayout = () => {
    const nextBlocks: LayoutBlock[] = [
      { id: 'header', type: 'HEADER', title: 'Personal Details', layoutSpan: 1, targetColumn: 'FULL' },
      { id: 'summary', type: 'SECTION', title: sectionLabel('summary', doc), layoutSpan: 1, targetColumn: 'FULL' },
      { id: 'skills', type: 'SECTION', title: sectionLabel('skills', doc) || 'Technical Skills', layoutSpan: 2, targetColumn: 'LEFT' },
      { id: 'interests', type: 'SECTION', title: sectionLabel('interests', doc) || 'Instruments', layoutSpan: 2, targetColumn: 'RIGHT' },
      { id: 'projects', type: 'SECTION', title: sectionLabel('projects', doc) || 'Academic Project', layoutSpan: 1, targetColumn: 'FULL' },
      { id: 'certifications', type: 'SECTION', title: sectionLabel('certifications', doc) || 'Certifications / ...', layoutSpan: 2, targetColumn: 'LEFT' },
      { id: 'custom', type: 'SECTION', title: 'Declaration', layoutSpan: 2, targetColumn: 'RIGHT' },
      { id: 'education', type: 'SECTION', title: sectionLabel('education', doc), layoutSpan: 1, targetColumn: 'FULL' },
      { id: 'languages', type: 'SECTION', title: sectionLabel('languages', doc), layoutSpan: 2, targetColumn: 'LEFT' },
      { id: 'work', type: 'SECTION', title: sectionLabel('work', doc) || 'Internship Exper...', layoutSpan: 2, targetColumn: 'RIGHT' },
      { id: 'page-break-default', type: 'PAGE_BREAK', title: 'Page break', layoutSpan: 1, targetColumn: 'FULL' },
    ]

    saveBlocks(nextBlocks)
  }

  return (
    <div className="space-y-6">
      {/* 1. COLUMNS SELECTOR */}
      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-2.5">
          Columns
        </label>
        <div className="grid grid-cols-3 gap-2.5">
          {/* ONE COLUMN */}
          <button
            type="button"
            onClick={() => setMode('ONE_COLUMN')}
            className={cn(
              'flex flex-col items-center gap-2 rounded-xl border p-3 transition text-center cursor-pointer',
              mode === 'ONE_COLUMN'
                ? 'border-primary bg-primary/10 ring-1 ring-primary text-primary shadow-xs'
                : 'border-border bg-surface hover:border-primary/50 text-muted-foreground'
            )}
          >
            <div className="flex h-10 w-full flex-col justify-center gap-1 rounded-md border border-border/80 bg-white p-2">
              <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
              <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
              <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
            </div>
            <span className="text-xs font-medium">One</span>
          </button>

          {/* TWO COLUMN */}
          <button
            type="button"
            onClick={() => setMode('TWO_COLUMN')}
            className={cn(
              'flex flex-col items-center gap-2 rounded-xl border p-3 transition text-center cursor-pointer',
              mode === 'TWO_COLUMN'
                ? 'border-primary bg-primary/10 ring-1 ring-primary text-primary shadow-xs'
                : 'border-border bg-surface hover:border-primary/50 text-muted-foreground'
            )}
          >
            <div className="flex h-10 w-full gap-1.5 rounded-md border border-border/80 bg-white p-2">
              <div className="flex flex-1 flex-col justify-center gap-1">
                <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
                <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
              </div>
              <div className="flex flex-1 flex-col justify-center gap-1">
                <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
                <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
              </div>
            </div>
            <span className="text-xs font-medium">Two</span>
          </button>

          {/* MIX MODE */}
          <button
            type="button"
            onClick={() => setMode('MIX')}
            className={cn(
              'flex flex-col items-center gap-2 rounded-xl border p-3 transition text-center cursor-pointer',
              mode === 'MIX'
                ? 'border-primary bg-primary/10 ring-1 ring-primary text-primary shadow-xs'
                : 'border-border bg-surface hover:border-primary/50 text-muted-foreground'
            )}
          >
            <div className="flex h-10 w-full flex-col justify-center gap-1 rounded-md border border-border/80 bg-white p-2">
              <span className="h-1.5 w-full rounded-full bg-indigo-600" />
              <div className="flex gap-1">
                <span className="h-1.5 w-1/2 rounded-full bg-indigo-500" />
                <span className="h-1.5 w-1/2 rounded-full bg-indigo-500" />
              </div>
              <span className="h-1.5 w-3/4 rounded-full bg-indigo-400" />
            </div>
            <span className="text-xs font-medium">Mix</span>
          </button>
        </div>
      </div>

      {/* 2. HEADER POSITION SELECTOR */}
      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-2.5">
          Header Position
        </label>
        <div className="grid grid-cols-3 gap-2.5">
          {/* TOP */}
          <button
            type="button"
            onClick={() => setHeaderPos('TOP')}
            className={cn(
              'flex flex-col items-center gap-2 rounded-xl border p-2.5 transition text-center cursor-pointer',
              headerPos === 'TOP'
                ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500 text-indigo-600 dark:text-indigo-400'
                : 'border-border bg-surface hover:border-border/80 text-muted-foreground'
            )}
          >
            <div className="flex h-12 w-full flex-col gap-1 rounded-md border border-border bg-white p-1.5">
              <div className="h-4 w-full bg-slate-400 rounded-xs" />
              <div className="h-2 w-full bg-slate-200 rounded-xs" />
            </div>
            <span className="text-xs font-medium">Top</span>
          </button>

          {/* LEFT */}
          <button
            type="button"
            onClick={() => setHeaderPos('LEFT')}
            className={cn(
              'flex flex-col items-center gap-2 rounded-xl border p-2.5 transition text-center cursor-pointer',
              headerPos === 'LEFT'
                ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500 text-indigo-600 dark:text-indigo-400'
                : 'border-border bg-surface hover:border-border/80 text-muted-foreground'
            )}
          >
            <div className="flex h-12 w-full gap-1 rounded-md border border-border bg-white p-1.5">
              <div className="h-full w-1/2 bg-slate-400 rounded-xs" />
              <div className="h-full w-1/2 bg-slate-200 rounded-xs" />
            </div>
            <span className="text-xs font-medium">Left</span>
          </button>

          {/* RIGHT */}
          <button
            type="button"
            onClick={() => setHeaderPos('RIGHT')}
            className={cn(
              'flex flex-col items-center gap-2 rounded-xl border p-2.5 transition text-center cursor-pointer',
              headerPos === 'RIGHT'
                ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500 text-indigo-600 dark:text-indigo-400'
                : 'border-border bg-surface hover:border-border/80 text-muted-foreground'
            )}
          >
            <div className="flex h-12 w-full gap-1 rounded-md border border-border bg-white p-1.5">
              <div className="h-full w-1/2 bg-slate-200 rounded-xs" />
              <div className="h-full w-1/2 bg-indigo-600 rounded-xs" />
            </div>
            <span className="text-xs font-medium">Right</span>
          </button>
        </div>
      </div>

      {/* 3. CHANGE SECTION LAYOUT - DRAG & DROP WITH SKELETON DROP TARGETS */}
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
                      const sectionBlocks = blocks.filter((b) => b.id !== 'header')
                      const rows: Array<{
                        id: string
                        type: 'FULL' | 'SPLIT'
                        fullBlock?: LayoutBlock
                        leftBlock?: LayoutBlock
                        rightBlock?: LayoutBlock
                        rowIndex: number
                      }> = []

                      let i = 0
                      let rIdx = 0
                      while (i < sectionBlocks.length) {
                        const b = sectionBlocks[i]
                        if (b.targetColumn === 'FULL' || b.type === 'PAGE_BREAK') {
                          rows.push({
                            id: `row-${b.id}`,
                            type: 'FULL',
                            fullBlock: b,
                            rowIndex: rIdx++,
                          })
                          i++
                        } else if (b.targetColumn === 'LEFT') {
                          const leftBlock = b
                          let rightBlock: LayoutBlock | undefined = undefined
                          if (
                            i + 1 < sectionBlocks.length &&
                            sectionBlocks[i + 1].targetColumn === 'RIGHT'
                          ) {
                            rightBlock = sectionBlocks[i + 1]
                            i += 2
                          } else {
                            i += 1
                          }
                          rows.push({
                            id: `row-split-${leftBlock.id}-${rightBlock?.id || 'empty'}`,
                            type: 'SPLIT',
                            leftBlock,
                            rightBlock,
                            rowIndex: rIdx++,
                          })
                        } else {
                          // RIGHT column block without preceding LEFT block
                          const rightBlock = b
                          rows.push({
                            id: `row-split-empty-${rightBlock.id}`,
                            type: 'SPLIT',
                            leftBlock: undefined,
                            rightBlock,
                            rowIndex: rIdx++,
                          })
                          i++
                        }
                      }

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

      {/* 4. COLUMN WIDTH ADJUSTMENT CONTROLS */}
      {(mode === 'MIX' || mode === 'TWO_COLUMN') && (
        <Slider
          label="Column Width"
          value={leftWidth}
          min={20}
          max={80}
          step={1}
          leftText={leftWidth}
          rightText={rightWidth}
          headerValueText={`${leftWidth}% / ${rightWidth}%`}
          onChange={(val) => {
            const nextRight = 100 - val
            updateMetadata((m) => {
              m.layout.leftWidthPercent = val
              m.layout.rightWidthPercent = nextRight
              m.layout.sidebarWidth = val / 100
            })
          }}
        />
      )}
    </div>
  )
}

function DroppableSectionColumn({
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
  onRemove: (id: string) => void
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
                {/* Visual animated drop space insertion above card to push card down */}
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
                  onRemove={() => onRemove(block.id)}
                />
              </div>
            )
          })}

          {/* Always available bottom drop target space */}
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

function SortableBlockCard({
  block,
  mode,
  isOverTarget,
  onRemove,
  onToggleColumn,
}: {
  block: LayoutBlock
  mode: LayoutModeType
  isOverTarget?: boolean
  onRemove: () => void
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

function BlockCardUI({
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
  onRemove: () => void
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

      {/* Action buttons */}
      <button
        type="button"
        onClick={onRemove}
        className="p-1 text-muted-foreground/60 hover:text-danger rounded transition-colors shrink-0 cursor-pointer"
        title="Remove block"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

function HeaderCardUI({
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

function EmptyDashedSlot({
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
