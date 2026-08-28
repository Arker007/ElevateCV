import { useState, useMemo } from 'react'
import {
  GraduationCap,
  Briefcase,
  Wrench,
  Globe,
  BadgeCheck,
  Sparkles,
  FolderGit2,
  BookOpen,
  Award,
  Building2,
  FileText,
  Quote,
  AlignLeft,
  Puzzle,
  Plus,
  Search,
} from 'lucide-react'
import { Modal, Input, Button, Tag } from 'antd'
import type { ResumeDocument } from '@/core/types/document'
import { CATEGORIZED_SECTIONS } from '@/core/sections/registry'
import { cn } from '@/shared/utils'

const ICON_COMPONENTS: Record<string, React.ComponentType<{ className?: string }>> = {
  GraduationCap,
  Briefcase,
  Wrench,
  Globe,
  BadgeCheck,
  Sparkles,
  FolderGit2,
  BookOpen,
  Award,
  Building2,
  FileText,
  Quote,
  AlignLeft,
  Puzzle,
}

export function SectionGallery({
  doc,
  available,
  onAdd,
  onAddCustom,
  onClose,
}: {
  doc: ResumeDocument
  available: string[]
  onAdd: (key: string, customLabel?: string) => void
  onAddCustom: (name?: string) => void
  onClose: () => void
}) {
  const [search, setSearch] = useState('')

  const filteredGroups = useMemo(() => {
    if (!search.trim()) return CATEGORIZED_SECTIONS
    const q = search.toLowerCase()
    return CATEGORIZED_SECTIONS.map((group) => ({
      ...group,
      items: group.items.filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          it.description.toLowerCase().includes(q) ||
          it.id.toLowerCase().includes(q)
      ),
    })).filter((group) => group.items.length > 0)
  }, [search])

  return (
    <Modal
      open
      onCancel={onClose}
      footer={null}
      width={780}
      centered
      title={
        <div className="flex flex-col gap-1 pr-6">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-base font-bold text-foreground">Add Resume Section</span>
          </div>
          <span className="text-xs text-muted-foreground font-normal">
            Choose from standard professional sections or create custom ones.
          </span>
        </div>
      }
      styles={{
        content: {
          padding: '20px 24px',
          borderRadius: '16px',
        },
        body: {
          paddingTop: 12,
        },
      }}
    >
      <div className="space-y-4">
        {/* Search input */}
        <Input
          prefix={<Search className="w-3.5 h-3.5 text-muted-foreground mr-1" />}
          placeholder="Search sections (e.g. Work, Projects, Skills, Certificates)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          allowClear
          className="text-xs rounded-lg"
        />

        {/* Scrollable Section Catalog */}
        <div className="max-h-[60vh] overflow-y-auto space-y-5 pr-1">
          {filteredGroups.map((group) => (
            <div key={group.category} className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                <span>{group.category}</span>
                <span className="text-[10px] text-muted-foreground/70 font-normal">
                  {group.items.length} options
                </span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {group.items.map((sec) => {
                  const Icon = ICON_COMPONENTS[sec.icon] || Puzzle
                  const isAdded = !available.includes(sec.id)

                  return (
                    <div
                      key={sec.id}
                      onClick={() => {
                        if (!isAdded) {
                          onAdd(sec.id)
                          onClose()
                        }
                      }}
                      className={cn(
                        'flex flex-col p-3 rounded-xl border transition-all text-left select-none',
                        isAdded
                          ? 'border-border/50 bg-muted/20 text-muted-foreground/50 cursor-default opacity-60'
                          : 'border-border/80 bg-surface hover:border-primary hover:bg-primary/5 hover:shadow-xs cursor-pointer text-foreground'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <Icon
                            className={cn(
                              'w-4 h-4 shrink-0',
                              isAdded ? 'text-muted-foreground/40' : 'text-primary'
                            )}
                          />
                          <span className="text-xs font-bold truncate">{sec.label}</span>
                        </div>
                        {isAdded ? (
                          <Tag className="m-0 border-none bg-muted text-muted-foreground text-[10px] px-1.5 py-0 rounded font-medium">
                            Added
                          </Tag>
                        ) : (
                          <Plus className="w-3.5 h-3.5 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                        )}
                      </div>
                      <p
                        className={cn(
                          'text-[11px] leading-relaxed line-clamp-2',
                          isAdded ? 'text-muted-foreground/40' : 'text-muted-foreground'
                        )}
                      >
                        {sec.description}
                      </p>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}

          {/* Custom Section Block */}
          <div className="pt-2 border-t border-border space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Custom &amp; Specialized
            </h3>
            <div
              onClick={() => {
                onAddCustom()
                onClose()
              }}
              className="flex items-start gap-3 p-3.5 rounded-xl border border-dashed border-primary/50 hover:border-primary bg-primary/5 hover:bg-primary/10 transition-all cursor-pointer select-none"
            >
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
                <Plus className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-foreground block">
                  Add Custom Section
                </span>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Create a custom section with your own title, subtitle, dates, and bullet points.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  )
}
