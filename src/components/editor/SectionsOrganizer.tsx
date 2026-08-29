import { createPortal } from 'react-dom'
import { useState } from 'react'
import {
  GripVertical,
  Eye,
  EyeOff,
  ChevronDown,
  Plus,
  Trash2,
  MoreHorizontal,
  ArrowLeftRight,
  Check,
  List,
  Paintbrush,
  Sparkles,
  LayoutGrid,
  Columns,
  Search,
} from 'lucide-react'
import { Button, Tag, Tooltip, Dropdown, Segmented, Slider } from 'antd'
import type { MenuProps } from 'antd'
import type { ResumeDocument } from '@/core/types/document'
import { useResumeStore } from '@/core/store/useResumeStore'
import { uid, cn } from '@/shared/utils'
import { BODY_SECTION_KEYS, DEFAULT_LABELS, customKey, sectionLabel } from '@/core/sections'
import { sectionIconFor } from '@/components/icons/sectionIcons'
import { SectionBoard } from './SectionBoard'
import { SectionItemsEditor } from './SectionItemEditors'
import { SectionGallery } from './SectionGallery'
import { SectionCustomizationPanel } from '@/templates/_shared/SectionGear'

const iconFor = sectionIconFor

function countItems(doc: ResumeDocument, key: string): number {
  if (key === 'summary') return doc.content.basics.summary ? 1 : 0
  if (key.startsWith('custom-')) {
    const id = key.slice('custom-'.length)
    return (doc.content.custom || []).find((c) => c.id === id)?.items?.length ?? 0
  }
  return ((doc.content as unknown as Record<string, unknown[]>)[key] ?? []).length
}

const POPULAR_QUICK_SECTIONS = [
  { id: 'projects', label: 'Projects' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'skills', label: 'Skills' },
  { id: 'languages', label: 'Languages' },
]

export function SectionsOrganizer({ doc }: { doc: ResumeDocument }) {
  const updateMetadata = useResumeStore((s) => s.updateMetadata)
  const updateDoc = useResumeStore((s) => s.updateDoc)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [addOpen, setAddOpen] = useState(false)

  const layout = doc.metadata.layout
  const twoCol = layout.columns === 2

  const effectiveMain = twoCol
    ? layout.main
    : [...layout.main, ...layout.aside.filter((k) => !layout.main.includes(k))]
  const effectiveAside = twoCol ? layout.aside : []

  const setColumns = (main: string[], aside: string[]) =>
    updateMetadata((m) => {
      m.layout.main = main
      m.layout.aside = twoCol ? aside : []
    })

  const toggleHidden = (key: string) =>
    updateMetadata((m) => {
      const set = new Set(m.layout.hidden)
      set.has(key) ? set.delete(key) : set.add(key)
      m.layout.hidden = [...set]
    })

  const moveColumn = (key: string) =>
    updateMetadata((m) => {
      const inMain = m.layout.main.includes(key)
      const from = inMain ? 'main' : 'aside'
      const to = inMain ? 'aside' : 'main'
      m.layout[from] = m.layout[from].filter((k) => k !== key)
      m.layout[to] = [...m.layout[to], key]
    })

  const removeSection = (key: string) => {
    if (key.startsWith('custom-')) {
      const id = key.slice('custom-'.length)
      updateDoc((d) => {
        d.content.custom = d.content.custom.filter((c) => c.id !== id)
        strip(d.metadata.layout, key)
      })
    } else {
      updateMetadata((m) => {
        strip(m.layout, key)
        m.layout.hidden.push(key)
      })
    }
  }

  const renameSection = (key: string, label: string) => {
    if (key.startsWith('custom-')) {
      const id = key.slice('custom-'.length)
      updateDoc((d) => {
        const sec = d.content.custom.find((c) => c.id === id)
        if (sec) sec.name = label || 'Custom Section'
      })
    } else {
      updateMetadata((m) => {
        if (label.trim() && label !== DEFAULT_LABELS[key]) m.layout.headings[key] = label
        else delete m.layout.headings[key]
      })
    }
  }

  const addStandard = (key: string, customLabel?: string) => {
    updateMetadata((m) => {
      if (!m.layout.main.includes(key) && !m.layout.aside.includes(key)) m.layout.main.push(key)
      m.layout.hidden = m.layout.hidden.filter((k) => k !== key)
      if (customLabel) {
        if (!m.layout.headings) m.layout.headings = {}
        m.layout.headings[key] = customLabel
      }
    })
    setExpanded((prev) => new Set(prev).add(key))
    setAddOpen(false)
  }

  const addCustom = (name?: string) => {
    const id = uid()
    updateDoc((d) => {
      d.content.custom.push({ id, name: name || 'Custom Section', items: [] })
      d.metadata.layout.main.push(customKey(id))
    })
    setExpanded((prev) => new Set(prev).add(customKey(id)))
    setAddOpen(false)
  }

  const allVisibleKeys = [...effectiveMain, ...effectiveAside]
  const available = BODY_SECTION_KEYS.filter(
    (k) => !effectiveMain.includes(k) && !effectiveAside.includes(k)
  )

  const renderCard = (
    key: string,
    handle: { attributes: Record<string, unknown>; listeners: Record<string, unknown> | undefined }
  ) => (
    <SectionCard
      doc={doc}
      sectionKey={key}
      handle={handle}
      twoCol={twoCol}
      hidden={layout.hidden.includes(key)}
      open={expanded.has(key)}
      onToggle={() =>
        setExpanded((prev) => {
          const next = new Set(prev)
          if (next.has(key)) next.delete(key)
          else next.add(key)
          return next
        })
      }
      onHide={() => toggleHidden(key)}
      onMove={() => moveColumn(key)}
      onRemove={() => removeSection(key)}
      onRename={(l) => renameSection(key, l)}
    />
  )

  const allExpanded =
    allVisibleKeys.length > 0 && allVisibleKeys.every((k) => expanded.has(k))

  return (
    <div className="space-y-3.5">
      {/* Top Header Toolbar */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Columns className="w-3.5 h-3.5 text-primary" />
          <span>Resume Sections ({allVisibleKeys.length})</span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="link"
            size="small"
            onClick={() => {
              if (allExpanded) {
                setExpanded(new Set())
              } else {
                setExpanded(new Set(allVisibleKeys))
              }
            }}
            className="text-[11px] p-0 h-auto cursor-pointer"
          >
            {allExpanded ? 'Collapse All' : 'Expand All'}
          </Button>
        </div>
      </div>

      {/* Quick Add Strip for Common Sections */}
      <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl border border-border/80 bg-muted/20">
        <span className="text-[10px] font-semibold text-muted-foreground uppercase mr-1">
          Quick Add:
        </span>
        {POPULAR_QUICK_SECTIONS.map((sec) => {
          const isAdded = !available.includes(sec.id)
          return (
            <Button
              key={sec.id}
              size="small"
              disabled={isAdded}
              onClick={() => addStandard(sec.id)}
              className={cn(
                'text-[11px] h-6 px-2 rounded-md font-medium cursor-pointer transition-all',
                isAdded
                  ? 'opacity-40 cursor-default bg-transparent border-transparent'
                  : 'bg-surface hover:border-primary hover:text-primary shadow-2xs'
              )}
            >
              <Plus className="w-3 h-3 text-primary mr-0.5" />
              {sec.label}
            </Button>
          )
        })}
        <Button
          size="small"
          type="primary"
          onClick={() => setAddOpen(true)}
          className="text-[11px] h-6 px-2.5 rounded-md font-medium ml-auto cursor-pointer shadow-2xs"
        >
          + More Sections
        </Button>
      </div>

      {/* Section Reorder Board */}
      <SectionBoard
        main={effectiveMain}
        aside={effectiveAside}
        twoCol={twoCol}
        onChange={setColumns}
        renderCard={renderCard}
      />

      {twoCol && (
        <p className="text-[11px] text-muted-foreground/80 italic px-1">
          💡 Tip: Drag sections across columns to move them between main content and sidebar.
        </p>
      )}

      {/* 2-Column Width Distribution Slider */}
      <div className="rounded-xl border border-border/80 bg-surface/80 p-3 space-y-2 shadow-2xs">
        <div className="flex items-center justify-between text-xs font-medium text-foreground">
          <span className="flex items-center gap-1.5">
            <LayoutGrid className="w-3.5 h-3.5 text-primary" />
            2-Column Width Ratio
          </span>
          <span className="text-[11px] font-mono text-muted-foreground">
            {layout.sidebar === 'left'
              ? `${Math.round((layout.sidebarWidth ?? 0.5) * 100)}% / ${100 - Math.round((layout.sidebarWidth ?? 0.5) * 100)}%`
              : `${100 - Math.round((layout.sidebarWidth ?? 0.5) * 100)}% / ${Math.round((layout.sidebarWidth ?? 0.5) * 100)}%`}
          </span>
        </div>

        <Slider
          value={Math.round((layout.sidebarWidth ?? 0.5) * 100)}
          min={20}
          max={80}
          step={1}
          onChange={(val) => {
            updateMetadata((m) => {
              m.layout.sidebarWidth = val / 100
              m.layout.leftWidthPercent = layout.sidebar === 'left' ? val : 100 - val
              m.layout.rightWidthPercent = layout.sidebar === 'left' ? 100 - val : val
              if (m.layout.columns === 1) {
                m.layout.columns = 2
              }
            })
          }}
          className="my-1.5"
        />

        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>
            Left:{' '}
            <strong className="text-foreground">
              {layout.sidebar === 'left'
                ? `${Math.round((layout.sidebarWidth ?? 0.5) * 100)}% (Sidebar)`
                : `${100 - Math.round((layout.sidebarWidth ?? 0.5) * 100)}% (Main)`}
            </strong>
          </span>
          <span>
            Right:{' '}
            <strong className="text-foreground">
              {layout.sidebar === 'left'
                ? `${100 - Math.round((layout.sidebarWidth ?? 0.5) * 100)}% (Main)`
                : `${Math.round((layout.sidebarWidth ?? 0.5) * 100)}% (Sidebar)`}
            </strong>
          </span>
        </div>

        {!twoCol && (
          <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium pt-0.5">
            * Adjusting this slider enables 2-column layout mode.
          </p>
        )}
      </div>

      {/* Section Gallery Modal */}
      {addOpen && (
        <SectionGallery
          doc={doc}
          available={available}
          onAdd={addStandard}
          onAddCustom={addCustom}
          onClose={() => setAddOpen(false)}
        />
      )}
    </div>
  )
}

function strip(layout: ResumeDocument['metadata']['layout'], key: string) {
  layout.main = layout.main.filter((k) => k !== key)
  layout.aside = layout.aside.filter((k) => k !== key)
  layout.hidden = layout.hidden.filter((k) => k !== key)
  delete layout.headings[key]
}

function SectionCard({
  doc,
  sectionKey,
  handle,
  twoCol,
  hidden,
  open,
  onToggle,
  onHide,
  onMove,
  onRemove,
  onRename,
}: {
  doc: ResumeDocument
  sectionKey: string
  handle: { attributes: Record<string, unknown>; listeners: Record<string, unknown> | undefined }
  twoCol: boolean
  hidden: boolean
  open: boolean
  onToggle: () => void
  onHide: () => void
  onMove: () => void
  onRemove: () => void
  onRename: (label: string) => void
}) {
  const updateMetadata = useResumeStore((s) => s.updateMetadata)
  const [subTab, setSubTab] = useState<'content' | 'design'>('content')
  const [renaming, setRenaming] = useState(false)
  const Icon = iconFor(sectionKey)
  const label = sectionLabel(sectionKey, doc)
  const count = countItems(doc, sectionKey)
  const isCustom = sectionKey.startsWith('custom-')

  const menuItems: MenuProps['items'] = [
    {
      key: 'rename',
      label: 'Rename Section',
      icon: <Check className="h-3.5 w-3.5" />,
      onClick: () => setRenaming(true),
    },
    ...(twoCol
      ? [
          {
            key: 'move',
            label: 'Switch Column',
            icon: <ArrowLeftRight className="h-3.5 w-3.5" />,
            onClick: onMove,
          },
        ]
      : []),
    {
      type: 'divider',
    },
    {
      key: 'remove',
      label: isCustom ? 'Delete Section' : 'Remove from Resume',
      icon: <Trash2 className="h-3.5 w-3.5" />,
      danger: true,
      onClick: onRemove,
    },
  ]

  return (
    <div
      className={cn(
        'rounded-xl border bg-surface transition-all duration-150',
        hidden ? 'border-dashed border-border opacity-60' : 'border-border/80',
        open && 'shadow-sm border-primary/40 ring-1 ring-primary/20'
      )}
    >
      <div className="flex items-center gap-1.5 px-2 py-2">
        <button
          type="button"
          className="cursor-grab text-muted-foreground/40 hover:text-foreground active:cursor-grabbing p-1 transition-colors"
          {...handle.attributes}
          {...handle.listeners}
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <div className="flex items-center justify-center w-6 h-6 rounded-md bg-muted/50 text-primary shrink-0">
          <Icon className="h-3.5 w-3.5" />
        </div>

        {renaming ? (
          <input
            autoFocus
            defaultValue={label}
            className="h-7 flex-1 rounded border border-primary bg-surface px-2 text-xs font-medium text-foreground outline-hidden"
            onBlur={(e) => {
              onRename(e.target.value)
              setRenaming(false)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
            }}
          />
        ) : (
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-muted/40 cursor-pointer"
            onClick={onToggle}
          >
            <span className="truncate text-xs font-semibold text-foreground">{label}</span>
            {count > 0 && (
              <Tag className="m-0 border-none bg-muted text-muted-foreground text-[10px] px-1.5 py-0 rounded font-medium">
                {count}
              </Tag>
            )}
          </button>
        )}

        {twoCol && (
          <Tooltip title="Switch Column">
            <button
              type="button"
              className="p-1 rounded text-muted-foreground/60 hover:text-primary hover:bg-muted/50 transition cursor-pointer"
              onClick={onMove}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
        )}

        <Tooltip title={hidden ? 'Show Section' : 'Hide Section'}>
          <button
            type="button"
            className="p-1 rounded text-muted-foreground/60 hover:text-foreground hover:bg-muted/50 transition cursor-pointer"
            onClick={onHide}
          >
            {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </Tooltip>

        <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottomRight">
          <button
            type="button"
            className="p-1 rounded text-muted-foreground/60 hover:text-foreground hover:bg-muted/50 transition cursor-pointer"
            aria-label="Section options"
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </button>
        </Dropdown>

        <button
          type="button"
          className="p-1 rounded text-muted-foreground/60 hover:text-foreground hover:bg-muted/50 transition cursor-pointer"
          onClick={onToggle}
          aria-label={open ? 'Collapse' : 'Expand'}
        >
          <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
        </button>
      </div>

      {open && (
        <div className="border-t border-border p-3 space-y-3 bg-surface/50">
          <Segmented
            block
            size="small"
            value={subTab}
            onChange={(val) => setSubTab(val as 'content' | 'design')}
            className="mb-3"
            style={{ marginBottom: 12 }}
            options={[
              {
                value: 'content',
                label: (
                  <span className="inline-flex items-center justify-center gap-1.5 text-xs font-medium">
                    <List className="h-3.5 w-3.5" /> Content Items
                  </span>
                ),
              },
              {
                value: 'design',
                label: (
                  <span className="inline-flex items-center justify-center gap-1.5 text-xs font-medium">
                    <Paintbrush className="h-3.5 w-3.5" /> Style &amp; Layout
                  </span>
                ),
              },
            ]}
          />

          {subTab === 'content' ? (
            <SectionItemsEditor doc={doc} sectionKey={sectionKey} />
          ) : (
            <div className="rounded-lg border border-border/80 bg-surface/80 p-2.5">
              <SectionCustomizationPanel sectionKey={sectionKey} doc={doc} editMeta={updateMetadata} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
