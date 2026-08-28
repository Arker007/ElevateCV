import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { loadDoc } from '@/features/storage/storage'
import { useResumeStore } from '@/core/store/useResumeStore'
import { useAutosave } from '@/hooks/useAutosave'
import { Editor } from '@/components/editor/Editor'
import { useTitle } from '@/lib/useTitle'
import { AntLoadingScreen } from '@/shared/ui/AntLoadingScreen'

export function EditorPage() {
  useTitle('Resume Editor · ElevateCV')
  const { id } = useParams<{ id: string }>()
  const load = useResumeStore((s) => s.load)
  const close = useResumeStore((s) => s.close)
  const doc = useResumeStore((s) => s.doc)
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>(() => {
    return doc && doc.id === id ? 'ready' : 'loading'
  })
  useAutosave()

  useEffect(() => {
    if (!id) return
    let active = true

    // If document is already loaded in store for this ID, mark ready immediately
    if (useResumeStore.getState().doc?.id === id) {
      setStatus('ready')
      return
    }

    setStatus('loading')
    loadDoc(id).then((d) => {
      if (!active) return
      if (d) {
        load(d)
        // Reset undo history so it never crosses documents.
        useResumeStore.temporal.getState().clear()
        setStatus('ready')
      } else {
        setStatus('missing')
      }
    })
    return () => {
      active = false
      close()
    }
  }, [id, load, close])

  if (status === 'loading') {
    return (
      <AntLoadingScreen
        tip="Opening Resume…"
        description="Loading layout tokens and document model"
        fullScreen={true}
      />
    )
  }
  if (status === 'missing' || !doc) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-white dark:bg-[#141414] text-[#000000e0] dark:text-[#ffffffd9] font-sans">
        <p className="text-base font-semibold">Resume not found</p>
        <Link to="/app" className="inline-flex items-center justify-center rounded-md bg-[#1677ff] hover:bg-[#4096ff] px-4 py-1.5 text-xs font-medium !text-white shadow-sm transition">
          Back to dashboard
        </Link>
      </div>
    )
  }
  return <Editor doc={doc} />
}

// Backwards compatibility export alias
export const EditorRoute = EditorPage
