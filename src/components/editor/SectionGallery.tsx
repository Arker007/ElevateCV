import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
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
} from 'lucide-react'
import type { ResumeDocument } from '@/core/types/document'
import { CATEGORIZED_SECTIONS } from '@/core/sections/registry'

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
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Add Content & Sections</h2>
            <p className="text-xs text-slate-500">
              Choose from standard professional sections or add custom content.
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Scroll Content */}
        <div className="relative min-h-0 flex-1 overflow-y-auto p-6 scrollbar-thin space-y-6">
          {CATEGORIZED_SECTIONS.map((group) => (
            <div key={group.category} className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {group.category}
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((sec) => {
                  const Icon = ICON_COMPONENTS[sec.icon] || Puzzle
                  const isAdded = !available.includes(sec.id)

                  return (
                    <button
                      key={sec.id}
                      disabled={isAdded}
                      onClick={() => {
                        onAdd(sec.id)
                        onClose()
                      }}
                      className={`group flex flex-col text-left p-4 rounded-xl border transition-all text-slate-800 ${
                        isAdded
                          ? 'border-slate-100 bg-slate-50 text-slate-400 cursor-default opacity-60'
                          : 'border-slate-200/80 bg-white hover:border-indigo-500 hover:bg-indigo-50/20 hover:shadow-sm cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <Icon className={`w-4 h-4 shrink-0 ${isAdded ? 'text-slate-300' : 'text-indigo-600'}`} />
                        <span className={`text-sm font-bold truncate ${isAdded ? 'text-slate-400' : 'text-slate-800'}`}>
                          {sec.label}
                        </span>
                        {isAdded && (
                          <span className="ml-auto text-[10px] font-semibold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                            Added
                          </span>
                        )}
                      </div>
                      <p className={`text-[11px] leading-relaxed line-clamp-2 ${isAdded ? 'text-slate-300' : 'text-slate-500 font-normal'}`}>
                        {sec.description}
                      </p>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}

          {/* Custom Section Card */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Custom
            </h3>
            <button
              onClick={() => {
                onAddCustom()
                onClose()
              }}
              className="group flex flex-col text-left p-4 w-full rounded-xl border border-dashed border-indigo-300 hover:border-indigo-600 bg-indigo-50/30 hover:bg-indigo-50/60 transition-all text-slate-800 cursor-pointer"
            >
              <div className="flex items-center gap-2 mb-1.5">
                <Plus className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="text-sm font-bold text-slate-800 truncate">
                  Add Custom Section
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-normal leading-relaxed">
                Create a fully custom section with a title of your choice, subheadings, dates, and bullet points.
              </p>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
