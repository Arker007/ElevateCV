import { useState } from 'react'
import { GripVertical, Trash2, Plus, ChevronDown } from 'lucide-react'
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
    <div className="space-y-2">
      {safeItems.length > 0 && (
        <SortableList
          ids={ids}
          onReorder={reorder}
          className="space-y-2"
          renderItem={(id, h) => {
            const it = safeItems.find((x) => x.id === id)
            if (!it) return null
            const open = expanded.has(id)
            const title = definition.itemTitle(it)
            const subtitle = definition.itemSubtitle ? definition.itemSubtitle(it) : ''

            return (
              <div className="rounded-lg border border-border bg-surface-muted/40">
                <div className="flex items-center gap-1 px-1.5 py-1.5">
                  <button
                    type="button"
                    className="cursor-grab text-muted-foreground/50 hover:text-muted-foreground active:cursor-grabbing"
                    {...h.attributes}
                    {...h.listeners}
                    aria-label="Drag to reorder"
                  >
                    <GripVertical className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 rounded px-1 py-1 text-left hover:bg-muted/50"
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
                        'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
                        open && 'rotate-180'
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{title}</span>
                      {subtitle && (
                        <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground/60 hover:bg-danger/10 hover:text-danger"
                    onClick={() => removeById(id)}
                    aria-label="Delete item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {open && (
                  <div className="space-y-3 border-t border-border p-3">
                    <EntryEditor
                      definition={definition}
                      item={it}
                      onChange={(updated) => updateItem(id, updated)}
                    />
                    {(sectionKey === 'work' || sectionKey === 'education' || sectionKey === 'volunteer') && (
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
      <button type="button" className="btn-outline btn-sm w-full" onClick={add}>
        <Plus className="h-4 w-4" /> Add {ADD_LABEL[sectionKey] ?? definition.singularLabel ?? 'item'}
      </button>
    </div>
  )
}

function SummaryEditor({ doc }: { doc: ResumeDocument }) {
  const update = useResumeStore((s) => s.updateContent)
  return (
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
  const mode: 'auto' | 'show' | 'hide' = item.badge === true ? 'show' : item.badge === false ? 'hide' : 'auto'
  const setMode = (m: 'auto' | 'show' | 'hide') =>
    patch((it) => {
      it.badge = m === 'auto' ? undefined : m === 'show'
    })
  const seg = (m: 'auto' | 'show' | 'hide', label: string) => (
    <button
      type="button"
      className={cn(
        'rounded px-2 py-0.5 text-[11px] font-medium transition',
        mode === m ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:bg-muted/60'
      )}
      aria-pressed={mode === m}
      onClick={() => setMode(m)}
    >
      {label}
    </button>
  )
  return (
    <Labeled label="Entry badge">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-white text-sm font-semibold',
            !hasLogo && !monogramOn && 'opacity-35'
          )}
          aria-hidden
        >
          {hasLogo ? <img src={item.logo} alt="" className="h-full w-full object-contain p-0.5" /> : letter || '·'}
        </span>
        <div className="flex items-center gap-0.5 rounded-md border border-border p-0.5">
          {seg('auto', 'Auto')}
          {seg('show', 'Show')}
          {seg('hide', 'Hide')}
        </div>
        <span className="min-w-0 text-[11px] leading-tight text-muted-foreground">
          {hasLogo ? (
            'Logo shows; the initial appears only without one.'
          ) : mode === 'auto' && !sectionOn ? (
            <>
              Section badges are off.{' '}
              <button
                type="button"
                className="underline decoration-dotted underline-offset-2 hover:text-foreground"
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
                Turn on for this section
              </button>
            </>
          ) : monogramOn ? (
            'Shows the initial beside this entry.'
          ) : (
            'Hidden for this entry.'
          )}
        </span>
      </div>
    </Labeled>
  )
}
