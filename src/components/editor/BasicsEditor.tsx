import { useState } from 'react'
import { Plus, Trash2, Camera, ImagePlus, X, ChevronsUpDown, Link as LinkIcon, Lightbulb, ChevronDown } from 'lucide-react'
import { useResumeStore } from '@/core/store/useResumeStore'
import { uid } from '@/shared/utils'
import type { ResumeDocument } from '@/core/types/document'
import { ImageCropper } from './ImageCropper'
import { SortableList, type DragHandle } from './SortableList'

interface BasicsEditorProps {
  doc: ResumeDocument
  onDone?: () => void
}

export function BasicsEditor({ doc, onDone }: BasicsEditorProps) {
  const update = useResumeStore((s) => s.updateContent)
  const updateDoc = useResumeStore((s) => s.updateDoc)
  const b = doc.content.basics
  const showPhoto = doc.metadata.layout.showPhoto
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [showCustomizations, setShowCustomizations] = useState(false)

  // Guarantee stable IDs on profiles
  const profiles = (b.profiles ?? []).map((p) => (p.id ? p : { ...p, id: uid() }))

  const onPhoto = (file?: File) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setCropSrc(String(reader.result))
    reader.readAsDataURL(file)
  }
  const onCropSave = (url: string) => {
    updateDoc((d) => {
      d.content.basics.image = url
      d.metadata.layout.showPhoto = true
    })
    setCropSrc(null)
  }

  // Built-in field keys + custom profile keys
  const allFieldKeys = ['email', 'phone', 'location', 'website', ...profiles.map((p) => p.id!)]
  const savedOrder = doc.metadata.layout.contactOrder ?? []

  // Compute exact active ordered list of IDs
  const sortedIds = [
    ...savedOrder.filter((key) => allFieldKeys.includes(key)),
    ...allFieldKeys.filter((key) => !savedOrder.includes(key)),
  ]

  const handleReorder = (newIds: string[]) => {
    updateDoc((d) => {
      d.metadata.layout.contactOrder = newIds
    })
  }

  const renderFieldItem = (id: string, h: DragHandle) => {
    const handleBtn = (
      <button
        type="button"
        className="text-slate-400 hover:text-slate-700 cursor-grab active:cursor-grabbing shrink-0 touch-none p-1"
        title="Drag to reorder field"
        {...h.attributes}
        {...h.listeners}
      >
        <ChevronsUpDown className="w-4 h-4" />
      </button>
    )

    if (id === 'email') {
      return (
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">Email</label>
          <div className="flex items-center gap-2">
            <input
              type="email"
              value={b.email ?? ''}
              onChange={(e) => update((c) => { c.basics.email = e.target.value })}
              placeholder="you@email.com"
              className="flex-1 text-xs h-9 px-3 rounded-lg bg-slate-100/60 border border-slate-200/60 focus:bg-white focus:border-slate-300 focus:outline-none transition-all text-slate-800"
            />
            {handleBtn}
          </div>
        </div>
      )
    }

    if (id === 'phone') {
      return (
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">Phone</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={b.phone ?? ''}
              onChange={(e) => update((c) => { c.basics.phone = e.target.value })}
              placeholder="+91 9157352635"
              className="flex-1 text-xs h-9 px-3 rounded-lg bg-slate-100/60 border border-slate-200/60 focus:bg-white focus:border-slate-300 focus:outline-none transition-all text-slate-800"
            />
            {handleBtn}
          </div>
        </div>
      )
    }

    if (id === 'location') {
      const locValue = [b.location?.city, b.location?.region].filter(Boolean).join(', ')
      return (
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">Location</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={locValue}
              onChange={(e) => {
                const val = e.target.value
                update((c) => {
                  const [city, ...rest] = val.split(',')
                  c.basics.location = {
                    ...c.basics.location,
                    city: (city || '').trim(),
                    region: rest.join(',').trim(),
                  }
                })
              }}
              placeholder="Ankleshwar, Gujarat, India"
              className="flex-1 text-xs h-9 px-3 rounded-lg bg-slate-100/60 border border-slate-200/60 focus:bg-white focus:border-slate-300 focus:outline-none transition-all text-slate-800"
            />
            {handleBtn}
          </div>
        </div>
      )
    }

    if (id === 'website') {
      const showLink = !!b.url && b.url !== 'https://'
      return (
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">Website</label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 flex items-center">
              <input
                type="text"
                value={b.url ?? ''}
                onChange={(e) => update((c) => { c.basics.url = e.target.value })}
                placeholder="https://yoursite.com"
                className="w-full text-xs h-9 pl-3 pr-16 rounded-lg bg-slate-100/60 border border-slate-200/60 focus:bg-white focus:border-slate-300 focus:outline-none transition-all text-slate-800"
              />
              {showLink && (
                <button
                  type="button"
                  onClick={() => {
                    const url = b.url.startsWith('http') ? b.url : `https://${b.url}`
                    window.open(url, '_blank')
                  }}
                  className="absolute right-2 top-1.5 inline-flex items-center gap-1 bg-[#eef2ff] hover:bg-[#e0e7ff] text-indigo-600 border border-indigo-200 px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors"
                >
                  <LinkIcon className="w-2.5 h-2.5" />
                  <span>Link</span>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => update((c) => { c.basics.url = '' })}
              className="text-slate-400 hover:text-rose-500 shrink-0 p-1"
              title="Remove Website"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            {handleBtn}
          </div>
        </div>
      )
    }

    // Custom profile / detail field
    const pIndex = profiles.findIndex((p) => p.id === id)
    if (pIndex === -1) return null
    const p = profiles[pIndex]
    const pValue = p.url || p.username
    const showProfileLink = !!pValue

    return (
      <div className="space-y-1">
        <label className="text-xs font-semibold text-slate-700">{p.network}</label>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 flex items-center">
            <input
              type="text"
              value={pValue}
              onChange={(e) =>
                update((c) => {
                  const val = e.target.value
                  if (c.basics.profiles?.[pIndex]) {
                    if (/^https?:\/\//.test(val)) {
                      c.basics.profiles[pIndex].url = val
                      c.basics.profiles[pIndex].username = val
                    } else {
                      c.basics.profiles[pIndex].username = val
                      c.basics.profiles[pIndex].url = val
                    }
                  }
                })
              }
              placeholder="Value or URL"
              className="w-full text-xs h-9 pl-3 pr-16 rounded-lg bg-slate-100/60 border border-slate-200/60 focus:bg-white focus:border-slate-300 focus:outline-none transition-all text-slate-800"
            />
            {showProfileLink && (
              <button
                type="button"
                onClick={() => {
                  const url = pValue.startsWith('http') ? pValue : `https://${pValue}`
                  window.open(url, '_blank')
                }}
                className="absolute right-2 top-1.5 inline-flex items-center gap-1 bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5] border border-[#c7d2fe] px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors"
              >
                <LinkIcon className="w-2.5 h-2.5" />
                <span>Link</span>
              </button>
            )}
          </div>
          <button
            type="button"
            className="text-slate-400 hover:text-rose-500 shrink-0 p-1"
            onClick={() =>
              update((c) => {
                c.basics.profiles = (c.basics.profiles ?? []).filter((item) => item.id !== id)
              })
            }
            aria-label="Remove detail"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          {handleBtn}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5 bg-white p-2 rounded-xl">
      {/* 1. Header with Title */}
      <div className="flex items-center justify-between pb-1">
        <h3 className="text-base font-bold text-slate-800">Edit Personal Details</h3>
      </div>

      {/* 2. Photo & Primary Name fields block */}
      <div className="flex items-start gap-4">
        <div className="flex-1 space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Full name</label>
            <input
              type="text"
              value={b.name}
              onChange={(e) => update((c) => { c.basics.name = e.target.value })}
              placeholder="VAISHALI SHARMA"
              className="w-full text-xs h-9 px-3 rounded-lg bg-slate-100/60 border border-slate-200/60 focus:bg-white focus:border-slate-300 focus:outline-none transition-all text-slate-800"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Professional title</label>
            <input
              type="text"
              value={b.label ?? ''}
              onChange={(e) => update((c) => { c.basics.label = e.target.value })}
              placeholder="M.Sc. Industrial Chemistry Graduate"
              className="w-full text-xs h-9 px-3 rounded-lg bg-slate-100/60 border border-slate-200/60 focus:bg-white focus:border-slate-300 focus:outline-none transition-all text-slate-800"
            />
          </div>
        </div>

        <div className="flex flex-col items-center shrink-0">
          <span className="text-xs font-semibold text-slate-700 mb-1.5">Photo</span>
          <PhotoPicker image={b.image} onPick={onPhoto} onClear={() => update((c) => { c.basics.image = '' })} />
        </div>
      </div>

      {/* 3. Reorderable list of contact details */}
      <div className="space-y-3.5">
        <SortableList
          ids={sortedIds}
          onReorder={handleReorder}
          className="space-y-3.5"
          renderItem={renderFieldItem}
        />
      </div>

      {/* 4. Add Details Option Row */}
      <AddDetailsSection doc={doc} profiles={profiles} />

      {cropSrc && <ImageCropper src={cropSrc} onCancel={() => setCropSrc(null)} onSave={onCropSave} />}
    </div>
  )
}

function PhotoPicker({ image, onPick, onClear }: { image?: string; onPick: (f?: File) => void; onClear: () => void }) {
  return (
    <div className="relative shrink-0">
      <label
        className="group relative flex h-24 w-24 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-slate-300 bg-slate-50 text-slate-400 transition-colors hover:border-indigo-500 hover:text-indigo-500"
        title="Upload a profile photo"
      >
        {image ? (
          <>
            <img src={image} alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-transparent transition-all group-hover:text-white">
              <Camera className="h-5 w-5" />
            </span>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1">
            <ImagePlus className="h-6 w-6 text-slate-300" />
            <span className="text-[10px] font-medium text-slate-400">Add photo</span>
          </div>
        )}
        <input type="file" accept="image/*" className="hidden" onChange={(e) => onPick(e.target.files?.[0])} />
      </label>
      {image && (
        <button
          type="button"
          onClick={onClear}
          className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white shadow ring-2 ring-white"
          aria-label="Remove photo"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}

const QUICK_DETAILS = [
  { label: 'Website', key: 'website' },
  { label: 'Nationality', key: 'Nationality' },
  { label: 'Date of Birth', key: 'Date of Birth' },
  { label: 'Visa', key: 'Visa' },
  { label: 'Passport or Id', key: 'Passport or Id' },
  { label: 'Availability', key: 'Availability' },
  { label: 'Marital Status', key: 'Marital Status' },
  { label: 'Driving License', key: 'Driving License' },
  { label: 'Gender', key: 'Gender' },
  { label: 'Languages', key: 'Languages' },
]

function AddDetailsSection({
  doc,
  profiles,
}: {
  doc: ResumeDocument
  profiles: Array<{ id?: string; network: string; username: string; url: string }>
}) {
  const update = useResumeStore((s) => s.updateContent)
  const updateDoc = useResumeStore((s) => s.updateDoc)
  const [showMore, setShowMore] = useState(false)
  const b = doc.content.basics

  const itemsToRender = showMore ? QUICK_DETAILS : QUICK_DETAILS.slice(0, 6)

  const handleAdd = (item: { label: string; key: string }) => {
    if (item.key === 'website') {
      if (!b.url) {
        update((c) => {
          c.basics.url = 'https://'
        })
      }
      return
    }

    const exists = profiles.some((p) => p.network.toLowerCase() === item.key.toLowerCase())
    if (!exists) {
      const newId = uid()
      update((c) => {
        c.basics.profiles = [
          ...(c.basics.profiles ?? []),
          { id: newId, network: item.key, username: '', url: '' },
        ]
      })
      updateDoc((d) => {
        d.metadata.layout.contactOrder = [...(d.metadata.layout.contactOrder ?? []), newId]
      })
    }
  }

  const isAdded = (item: { label: string; key: string }) => {
    if (item.key === 'website') return !!b.url
    return profiles.some((p) => p.network.toLowerCase() === item.key.toLowerCase())
  }

  return (
    <div className="space-y-2 pt-2.5 border-t border-slate-100">
      <h4 className="text-xs font-semibold text-slate-700">Add details</h4>
      <div className="flex flex-wrap gap-2 items-center">
        {itemsToRender.map((item) => {
          const added = isAdded(item)
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => handleAdd(item)}
              disabled={added}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                added
                  ? 'bg-slate-50 text-slate-400 border border-slate-100 cursor-default opacity-60'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 shadow-2xs active:scale-[0.98]'
              }`}
            >
              <Plus className="w-3.5 h-3.5 text-slate-500" />
              <span>{item.label}</span>
            </button>
          )
        })}
        <button
          type="button"
          onClick={() => setShowMore(!showMore)}
          className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors shadow-2xs"
        >
          {showMore ? 'Show Less' : 'Show More'}
        </button>
      </div>
    </div>
  )
}
