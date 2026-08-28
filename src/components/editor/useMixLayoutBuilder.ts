import { useState, useMemo } from 'react'
import type { ResumeDocument } from '@/core/types/document'
import { useResumeStore } from '@/core/store/useResumeStore'
import { uid } from '@/shared/utils'
import {
  LayoutModeType,
  HeaderPositionType,
  TargetColumnType,
  LayoutBlock,
  normalizeMode,
  normalizeHeaderPos,
  deriveInitialBlocks,
  syncMetadataLayoutBlocks,
  buildMixRows,
  PHOTO_LAYOUT_BLOCKS,
} from './mix-layout'
import type { DragEndEvent, DragOverEvent } from '@dnd-kit/core'

export function useMixLayoutBuilder(doc: ResumeDocument) {
  const updateMetadata = useResumeStore((s) => s.updateMetadata)

  const layout = doc.metadata.layout
  const mode = normalizeMode(layout.columns)
  const headerPos = normalizeHeaderPos(layout.headerPosition)

  const leftWidth = layout.leftWidthPercent ?? Math.round((layout.sidebarWidth || 0.5) * 100)
  const rightWidth = layout.rightWidthPercent ?? (100 - leftWidth)

  const blocks = useMemo<LayoutBlock[]>(
    () => deriveInitialBlocks(layout, mode, headerPos, doc),
    [layout.mixBlocks, layout.main, layout.aside, layout.hidden, layout.pageBreaks, mode, headerPos, doc]
  )

  const [activeId, setActiveId] = useState<string | null>(null)
  const [activeOverId, setActiveOverId] = useState<string | null>(null)

  const leftBlocks = useMemo(
    () => blocks.filter((b) => b.targetColumn === 'LEFT' || (mode === 'ONE_COLUMN' && b.targetColumn === 'FULL')),
    [blocks, mode]
  )

  const rightBlocks = useMemo(() => blocks.filter((b) => b.targetColumn === 'RIGHT'), [blocks])
  const fullBlocks = useMemo(() => blocks.filter((b) => b.targetColumn === 'FULL' && mode === 'MIX'), [blocks, mode])

  const saveBlocks = (nextBlocks: LayoutBlock[]) => {
    updateMetadata((m) => {
      syncMetadataLayoutBlocks(m, nextBlocks)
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
        
        m.layout.sidebarWidth = 0.5
        m.layout.leftWidthPercent = 50
        m.layout.rightWidthPercent = 50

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
        m.layout.mixBlocks = PHOTO_LAYOUT_BLOCKS(doc)
        m.layout.headerPosition = 'TOP'
        m.layout.sidebarWidth = 0.5
        m.layout.leftWidthPercent = 50
        m.layout.rightWidthPercent = 50
      } else {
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
      const rows = buildMixRows(otherBlocks)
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
    saveBlocks(PHOTO_LAYOUT_BLOCKS(doc))
  }

  return {
    mode,
    headerPos,
    leftWidth,
    rightWidth,
    blocks,
    leftBlocks,
    rightBlocks,
    fullBlocks,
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
  }
}
