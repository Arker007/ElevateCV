import { useState, useMemo } from 'react'
import {
  Plus,
  Trash2,
  Camera,
  ImagePlus,
  X,
  ChevronsUpDown,
  ExternalLink,
  Globe,
  Mail,
  Phone,
  MapPin,
  User,
  Briefcase,
  Layers,
  Sparkles,
} from 'lucide-react'
import { Input, Button, Tag, Tooltip, Divider, Dropdown } from 'antd'
import type { MenuProps } from 'antd'
import { useResumeStore } from '@/core/store/useResumeStore'
import { uid, cn } from '@/shared/utils'
import type { ResumeDocument } from '@/core/types/document'
import { ImageCropper } from './ImageCropper'
import { SortableList, type DragHandle } from './SortableList'

interface BasicsEditorProps {
  doc: ResumeDocument
  onDone?: () => void
}

const DETAIL_CATEGORIES = [
  {
    category: 'Web & Social',
    items: [
      { label: 'Website', key: 'website', icon: Globe },
      { label: 'LinkedIn', key: 'LinkedIn', icon: Globe },
      { label: 'GitHub', key: 'GitHub', icon: Globe },
      { label: 'Twitter / X', key: 'Twitter', icon: Globe },
      { label: 'Portfolio', key: 'Portfolio', icon: Globe },
    ],
  },
  {
    category: 'Personal & Legal',
    items: [
      { label: 'Nationality', key: 'Nationality' },
      { label: 'Date of Birth', key: 'Date of Birth' },
      { label: 'Visa / Work Permit', key: 'Visa' },
      { label: 'Passport or ID', key: 'Passport or Id' },
      { label: 'Availability', key: 'Availability' },
      { label: 'Driving License', key: 'Driving License' },
      { label: 'Languages', key: 'Languages' },
      { label: 'Marital Status', key: 'Marital Status' },
      { label: 'Gender', key: 'Gender' },
    ],
  },
]

export function BasicsEditor({ doc }: BasicsEditorProps) {
  const update = useResumeStore((s) => s.updateContent)
  const updateDoc = useResumeStore((s) => s.updateDoc)
  const b = doc.content.basics
  const [cropSrc, setCropSrc] = useState<string | null>(null)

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

  // Built-in active field keys + custom profile keys
  const hasWebsite = !!b.url
  const allFieldKeys = [
    'email',
    'phone',
    'location',
    ...(hasWebsite ? ['website'] : []),
    ...profiles.map((p) => p.id!).filter(Boolean),
  ]
  const savedOrder = doc.metadata.layout.contactOrder ?? []

  // Compute exact active ordered list of IDs, maintaining saved order and appending new additions to the bottom
  const sortedIds = [
    ...savedOrder.filter((key) => allFieldKeys.includes(key)),
    ...allFieldKeys.filter((key) => !savedOrder.includes(key)),
  ]

  const handleReorder = (newIds: string[]) => {
    updateDoc((d) => {
      d.metadata.layout.contactOrder = newIds
    })
  }

  // Calculate basics completion score
  const completionPercentage = useMemo(() => {
    let filled = 0
    let total = 4
    if (b.name?.trim()) filled++
    if (b.label?.trim()) filled++
    if (b.email?.trim()) filled++
    if (b.phone?.trim() || b.location?.city) filled++
    return Math.round((filled / total) * 100)
  }, [b.name, b.label, b.email, b.phone, b.location])

  const renderFieldItem = (id: string, h: DragHandle) => {
    const handleBtn = (
      <button
        type="button"
        className="text-muted-foreground/40 hover:text-foreground cursor-grab active:cursor-grabbing shrink-0 touch-none p-1 transition-colors"
        title="Drag to reorder contact field"
        {...h.attributes}
        {...h.listeners}
      >
        <ChevronsUpDown className="w-3.5 h-3.5" />
      </button>
    )

    if (id === 'email') {
      return (
        <div className="space-y-1 bg-surface-muted/30 p-2 rounded-lg border border-border/70 hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
              <Mail className="w-3 h-3 text-primary" /> Email Address
            </label>
            {handleBtn}
          </div>
          <Input
            type="email"
            size="small"
            value={b.email ?? ''}
            onChange={(e) => update((c) => { c.basics.email = e.target.value })}
            placeholder="you@email.com"
            className="text-xs rounded-md"
          />
        </div>
      )
    }

    if (id === 'phone') {
      return (
        <div className="space-y-1 bg-surface-muted/30 p-2 rounded-lg border border-border/70 hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
              <Phone className="w-3 h-3 text-primary" /> Phone Number
            </label>
            {handleBtn}
          </div>
          <Input
            size="small"
            value={b.phone ?? ''}
            onChange={(e) => update((c) => { c.basics.phone = e.target.value })}
            placeholder="+1 234 567 8900"
            className="text-xs rounded-md"
          />
        </div>
      )
    }

    if (id === 'location') {
      const locValue = [b.location?.city, b.location?.region].filter(Boolean).join(', ')
      return (
        <div className="space-y-1 bg-surface-muted/30 p-2 rounded-lg border border-border/70 hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
              <MapPin className="w-3 h-3 text-primary" /> Location / City
            </label>
            {handleBtn}
          </div>
          <Input
            size="small"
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
            placeholder="City, State / Country"
            className="text-xs rounded-md"
          />
        </div>
      )
    }

    if (id === 'website') {
      const showLink = !!b.url && b.url !== 'https://'
      return (
        <div className="space-y-1 bg-surface-muted/30 p-2 rounded-lg border border-border/70 hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
              <Globe className="w-3 h-3 text-primary" /> Website / Portfolio
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => update((c) => { c.basics.url = '' })}
                className="text-muted-foreground/50 hover:text-destructive p-0.5 cursor-pointer"
                title="Remove Website"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              {handleBtn}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Input
              size="small"
              value={b.url ?? ''}
              onChange={(e) => update((c) => { c.basics.url = e.target.value })}
              placeholder="https://yoursite.com"
              className="text-xs rounded-md flex-1"
            />
            {showLink && (
              <Button
                size="small"
                type="text"
                icon={<ExternalLink className="w-3 h-3 text-primary" />}
                onClick={() => {
                  const url = b.url.startsWith('http') ? b.url : `https://${b.url}`
                  window.open(url, '_blank')
                }}
                className="text-[10px] px-1.5 cursor-pointer"
                title="Open link in new tab"
              />
            )}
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
      <div className="space-y-1 bg-surface-muted/30 p-2 rounded-lg border border-border/70 hover:border-primary/40 transition-colors">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5 truncate">
            <Layers className="w-3 h-3 text-primary shrink-0" /> {p.network}
          </label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="text-muted-foreground/50 hover:text-destructive p-0.5 cursor-pointer"
              onClick={() =>
                update((c) => {
                  c.basics.profiles = (c.basics.profiles ?? []).filter((item) => item.id !== id)
                })
              }
              title={`Remove ${p.network}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            {handleBtn}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Input
            size="small"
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
            placeholder={`Enter ${p.network} or link`}
            className="text-xs rounded-md flex-1"
          />
          {showProfileLink && (
            <Button
              size="small"
              type="text"
              icon={<ExternalLink className="w-3 h-3 text-primary" />}
              onClick={() => {
                const url = pValue.startsWith('http') ? pValue : `https://${pValue}`
                window.open(url, '_blank')
              }}
              className="text-[10px] px-1.5 cursor-pointer"
              title="Open link in new tab"
            />
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* 1. Header with Photo & Primary Identity */}
      <div className="flex items-start gap-3 p-3 rounded-xl border border-border/80 bg-surface/80 shadow-2xs">
        <PhotoPicker
          image={b.image}
          onPick={onPhoto}
          onClear={() =>
            updateDoc((d) => {
              d.content.basics.image = ''
              d.metadata.layout.showPhoto = false
            })
          }
        />

        <div className="flex-1 space-y-2 min-w-0">
          <div>
            <label className="text-[11px] font-semibold text-foreground flex items-center gap-1 mb-1">
              <User className="w-3 h-3 text-primary" /> Full Name
            </label>
            <Input
              size="small"
              value={b.name}
              onChange={(e) => update((c) => { c.basics.name = e.target.value })}
              placeholder="e.g. Johnathan Doe"
              className="text-xs font-medium rounded-md"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-foreground flex items-center gap-1 mb-1">
              <Briefcase className="w-3 h-3 text-primary" /> Professional Title
            </label>
            <Input
              size="small"
              value={b.label ?? ''}
              onChange={(e) => update((c) => { c.basics.label = e.target.value })}
              placeholder="e.g. Senior Software Architect"
              className="text-xs rounded-md"
            />
          </div>
        </div>
      </div>

      {/* 2. Reorderable Contact Details List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Contact Information
          </span>
          <span className="text-[10px] text-muted-foreground/80">
            Drag handles to reorder
          </span>
        </div>

        <SortableList
          ids={sortedIds}
          onReorder={handleReorder}
          className="space-y-2"
          renderItem={renderFieldItem}
        />
      </div>

      {/* 3. Add Details Categorized Section */}
      <AddDetailsCategorized doc={doc} profiles={profiles} />

      {cropSrc && <ImageCropper src={cropSrc} onCancel={() => setCropSrc(null)} onSave={onCropSave} />}
    </div>
  )
}

function PhotoPicker({
  image,
  onPick,
  onClear,
}: {
  image?: string
  onPick: (f?: File) => void
  onClear: () => void
}) {
  return (
    <div className="relative shrink-0 flex flex-col items-center">
      <label
        className={cn(
          'group relative flex h-20 w-20 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed transition-all shadow-2xs',
          image
            ? 'border-primary/60 hover:border-primary'
            : 'border-border hover:border-primary/80 bg-muted/30 hover:bg-primary/5'
        )}
        title="Click to upload profile photo"
      >
        {image ? (
          <>
            <img src={image} alt="Profile" className="h-full w-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-transparent transition-all group-hover:text-white backdrop-blur-[0.5px]">
              <Camera className="h-5 w-5" />
            </span>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1 p-1 text-center">
            <ImagePlus className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
            <span className="text-[9px] font-semibold text-muted-foreground group-hover:text-primary transition-colors leading-none">
              Add Photo
            </span>
          </div>
        )}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onPick(e.target.files?.[0])}
        />
      </label>

      {image && (
        <button
          type="button"
          onClick={onClear}
          className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow-sm ring-2 ring-surface hover:scale-110 transition-transform cursor-pointer"
          aria-label="Remove photo"
          title="Remove photo"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  )
}

function AddDetailsCategorized({
  doc,
  profiles,
}: {
  doc: ResumeDocument
  profiles: Array<{ id?: string; network: string; username: string; url: string }>
}) {
  const update = useResumeStore((s) => s.updateContent)
  const updateDoc = useResumeStore((s) => s.updateDoc)
  const [showAll, setShowAll] = useState(false)
  const b = doc.content.basics

  const handleAdd = (key: string, label: string) => {
    if (key === 'website') {
      if (!b.url) {
        update((c) => {
          c.basics.url = 'https://'
        })
        updateDoc((d) => {
          const currentOrder = d.metadata.layout.contactOrder ?? []
          if (!currentOrder.includes('website')) {
            d.metadata.layout.contactOrder = [...currentOrder, 'website']
          }
        })
      }
      return
    }

    const exists = profiles.some((p) => p.network.toLowerCase() === key.toLowerCase())
    if (!exists) {
      const newId = uid()
      update((c) => {
        c.basics.profiles = [
          ...(c.basics.profiles ?? []),
          { id: newId, network: label, username: '', url: '' },
        ]
      })
      updateDoc((d) => {
        d.metadata.layout.contactOrder = [...(d.metadata.layout.contactOrder ?? []), newId]
      })
    }
  }

  const isAdded = (key: string) => {
    if (key === 'website') return !!b.url
    return profiles.some((p) => p.network.toLowerCase() === key.toLowerCase())
  }

  return (
    <div className="space-y-2.5 pt-3 border-t border-border">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Sparkles className="w-3 h-3 text-primary" /> Add More Details
        </span>
        <Button
          type="link"
          size="small"
          onClick={() => setShowAll((s) => !s)}
          className="text-[11px] p-0 h-auto cursor-pointer"
        >
          {showAll ? 'Show Compact' : 'Show All Fields'}
        </Button>
      </div>

      <div className="space-y-3">
        {DETAIL_CATEGORIES.map((cat) => {
          const items = showAll ? cat.items : cat.items.slice(0, 4)
          return (
            <div key={cat.category} className="space-y-1.5">
              <span className="text-[10px] font-semibold text-muted-foreground/80 uppercase">
                {cat.category}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {items.map((item) => {
                  const added = isAdded(item.key)
                  return (
                    <Button
                      key={item.key}
                      size="small"
                      disabled={added}
                      onClick={() => handleAdd(item.key, item.label)}
                      icon={
                        added ? undefined : (
                          <Plus className="w-3 h-3 text-primary" />
                        )
                      }
                      className={cn(
                        'text-[11px] rounded-lg h-7 px-2 flex items-center gap-1 cursor-pointer transition-all',
                        added
                          ? 'opacity-50 cursor-default bg-muted/20 border-border/40 text-muted-foreground'
                          : 'hover:border-primary hover:text-primary bg-surface shadow-2xs'
                      )}
                    >
                      <span>{item.label}</span>
                      {added && <span className="text-[9px] text-muted-foreground ml-0.5">✓</span>}
                    </Button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
