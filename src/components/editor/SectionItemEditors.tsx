import { useState } from 'react'
import { GripVertical, Trash2, Plus, ChevronDown, Sparkles, Inbox } from 'lucide-react'
import { Button, Tag, Tooltip, Segmented, Popconfirm } from 'antd'
import { useResumeStore } from '@/core/store/useResumeStore'
import type { ResumeContent, ResumeDocument } from '@/core/types/document'
import { cn } from '@/shared/utils'
import { newItem, removeItem, entryBadgeOn, ADD_LABEL } from '@/core/sections'
import { getSectionDefinition } from '@/core/sections/registry'
import { SortableList } from './SortableList'
import { Labeled } from '@/shared/ui'
import { RichTextEditor } from './fields/RichTextEditor'
import { EntryEditor } from './EntryEditor'

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyItem = Record<string, any>

/** Returns the live items array for a section key (standard or custom). */
function getItems(content: ResumeContent, sectionKey: string): AnyItem[] {
  if (sectionKey.startsWith('custom-')) {
    const id = sectionKey.slice('custom-'.length)
    return content.custom.find((c) => c.id === id)?.items ?? []
  }
  return (content as any)[sectionKey] ?? []
}

export function SectionItemsEditor({ doc, sectionKey }: { doc: ResumeDocument; sectionKey: string }) {
  const update = useResumeStore((s) => s.updateContent)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  if (sectionKey === 'summary') return <SummaryEditor doc={doc} />

  const definition = getSectionDefinition(sectionKey)
  const isCustom = sectionKey.startsWith('custom-')
  const customId = isCustom ? sectionKey.slice('custom-'.length) : null
  const items = getItems(doc.content, sectionKey)

  const mutate = (fn: (list: AnyItem[]) => void) =>
    update((c) => {
      let list = isCustom ? c.custom.find((x) => x.id === customId)?.items : (c as any)[sectionKey]
      if (!list && !isCustom) {
        ;(c as any)[sectionKey] = []
        list = (c as any)[sectionKey]
      }
      if (list) fn(list as AnyItem[])
    })

  const updateItem = (id: string, updated: AnyItem) =>
    mutate((list) => {
      const idx = list.findIndex((x) => x.id === id)
      if (idx >= 0) list[idx] = updated
    })

  const removeById = (id: string) => update((c) => removeItem(c, sectionKey, id))

  const reorder = (order: string[]) =>
    mutate((list) => {
      const byId = new Map(list.map((x) => [x.id, x]))
      const next = order.map((id) => byId.get(id)).filter(Boolean) as AnyItem[]
      list.length = 0
      list.push(...next)
    })

  const add = () => {
    const it = newItem(sectionKey)
    mutate((list) => list.push(it))
    setExpanded((s) => new Set(s).add(it.id))
  }

  const safeItems = items || []
  const ids = safeItems.map((it) => it.id as string)

  return (
    <div className="space-y-2.5">
      {safeItems.length === 0 ? (
        <div className="p-4 rounded-xl border border-dashed border-border/80 bg-muted/20 text-center space-y-2">
          <p className="text-xs text-muted-foreground">
            No entries added yet in this section.
          </p>
          <Button
            type="dashed"
            size="small"
            icon={<Plus className="w-3.5 h-3.5" />}
            onClick={add}
            className="text-xs font-medium cursor-pointer"
          >
            Add First {ADD_LABEL[sectionKey] ?? definition.singularLabel ?? 'Entry'}
          </Button>
        </div>
      ) : (
        <SortableList
          ids={ids}
          onReorder={reorder}
          className="space-y-2"
          renderItem={(id, h) => {
            const it = safeItems.find((x) => x.id === id)
            if (!it) return null
            const open = expanded.has(id)
            const title = definition.itemTitle(it) || 'Untitled Entry'
            const subtitle = definition.itemSubtitle ? definition.itemSubtitle(it) : ''

            return (
              <div
                className={cn(
                  'rounded-xl border bg-surface transition-all',
                  open
                    ? 'border-primary/40 shadow-xs ring-1 ring-primary/20'
                    : 'border-border/80 hover:border-border'
                )}
              >
                <div className="flex items-center gap-1 px-2 py-1.5">
                  <button
                    type="button"
                    className="cursor-grab text-muted-foreground/40 hover:text-foreground active:cursor-grabbing p-1 transition-colors"
                    {...h.attributes}
                    {...h.listeners}
                    aria-label="Drag to reorder entry"
                  >
                    <GripVertical className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-muted/40 cursor-pointer"
                    onClick={() =>
                      setExpanded((s) => {
                        const n = new Set(s)
                        n.has(id) ? n.delete(id) : n.add(id)
                        return n
                      })
                    }
                  >
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform',
                        open && 'rotate-180'
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-foreground">
                        {title}
                      </span>
                      {subtitle && (
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {subtitle}
                        </span>
                      )}
                    </div>
                  </button>

                  <Tooltip title="Delete Entry">
                    <button
                      type="button"
                      className="p-1 rounded text-muted-foreground/50 hover:text-destructive hover:bg-destructive/10 transition cursor-pointer"
                      onClick={() => removeById(id)}
                      aria-label="Delete entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>
                </div>

                {open && (
                  <div className="space-y-3 border-t border-border/80 p-3 bg-surface/40">
                    <EntryEditor
                      definition={definition}
                      item={it}
                      onChange={(updated) => updateItem(id, updated)}
                    />
                    {(sectionKey === 'work' ||
                      sectionKey === 'education' ||
                      sectionKey === 'volunteer') && (
                      <BadgeRow
                        sectionKey={sectionKey}
                        item={it}
                        patch={(fn) => {
                          const clone = { ...it }
                          fn(clone)
                          updateItem(id, clone)
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            )
          }}
        />
      )}

      {safeItems.length > 0 && (
        <Button
          type="dashed"
          size="small"
          block
          icon={<Plus className="w-3.5 h-3.5 text-primary" />}
          onClick={add}
          className="text-xs font-medium h-8 rounded-lg cursor-pointer hover:border-primary hover:text-primary"
        >
          Add {ADD_LABEL[sectionKey] ?? definition.singularLabel ?? 'item'}
        </Button>
      )}
    </div>
  )
}

function SummaryEditor({ doc }: { doc: ResumeDocument }) {
  const update = useResumeStore((s) => s.updateContent)
  return (
    <div className="space-y-1.5">
      <RichTextEditor
        value={doc.content.basics.summary ?? ''}
        onChange={(v) =>
          update((c) => {
            c.basics.summary = v
          })
        }
        placeholder="2–3 punchy lines: who you are, your strongest skills, and the impact you bring…"
        minHeight={110}
      />
    </div>
  )
}

function BadgeRow({
  sectionKey,
  item,
  patch,
}: {
  sectionKey: string
  item: AnyItem
  patch: (fn: (it: AnyItem) => void) => void
}) {
  const doc = useResumeStore((s) => s.doc)
  const updateMetadata = useResumeStore((s) => s.updateMetadata)
  if (!doc) return null
  const sectionOn = doc.metadata.layout.sectionSettings?.[sectionKey]?.showBadges === true
  const src =
    sectionKey === 'education'
      ? item.institution || item.area
      : sectionKey === 'volunteer'
        ? item.organization || item.position
        : item.name || item.position
  const letter = String(src || '')
    .trim()
    .charAt(0)
    .toUpperCase()
  const hasLogo = !!item.logo && /^(data:image\/|blob:)/i.test(item.logo)
  const monogramOn = entryBadgeOn(item, { showBadges: sectionOn })
  const mode: 'auto' | 'show' | 'hide' =
    item.badge === true ? 'show' : item.badge === false ? 'hide' : 'auto'

  const setMode = (m: 'auto' | 'show' | 'hide') =>
    patch((it) => {
      it.badge = m === 'auto' ? undefined : m === 'show'
    })

  return (
    <Labeled label="Entry Badge / Monogram">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-white text-xs font-bold text-foreground shadow-2xs',
            !hasLogo && !monogramOn && 'opacity-40'
          )}
          aria-hidden
        >
          {hasLogo ? (
            <img src={item.logo} alt="" className="h-full w-full object-contain p-0.5" />
          ) : (
            letter || '·'
          )}
        </span>

        <Segmented
          size="small"
          value={mode}
          onChange={(v) => setMode(v as 'auto' | 'show' | 'hide')}
          options={[
            { value: 'auto', label: 'Auto' },
            { value: 'show', label: 'Show' },
            { value: 'hide', label: 'Hide' },
          ]}
        />

        <span className="min-w-0 text-[10px] leading-tight text-muted-foreground">
          {hasLogo ? (
            'Logo icon active.'
          ) : mode === 'auto' && !sectionOn ? (
            <>
              Section badges disabled.{' '}
              <button
                type="button"
                className="underline text-primary cursor-pointer"
                onClick={() =>
                  updateMetadata((m) => {
                    if (!m.layout.sectionSettings) m.layout.sectionSettings = {}
                    m.layout.sectionSettings[sectionKey] = {
                      ...(m.layout.sectionSettings[sectionKey] ?? {}),
                      showBadges: true,
                    }
                  })
                }
              >
                Enable for section
              </button>
            </>
          ) : monogramOn ? (
            'Shows initial badge.'
          ) : (
            'Hidden.'
          )}
        </span>
      </div>
    </Labeled>
  )
}
