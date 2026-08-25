import { useStore } from 'zustand'
import { useResumeStore } from '@/core/store/useResumeStore'
import type { ResumeContent, ResumeDocument } from '@/core/types/document'
import type { Metadata } from '@/core/types/metadata'
import type { TemplateDefaults } from '@/core/types/template'

export function useResumeDoc() {
  const doc = useResumeStore((s) => s.doc)
  const dirty = useResumeStore((s) => s.dirty)
  const lastSavedAt = useResumeStore((s) => s.lastSavedAt)
  const load = useResumeStore((s) => s.load)
  const close = useResumeStore((s) => s.close)
  const markSaved = useResumeStore((s) => s.markSaved)
  return { doc, dirty, lastSavedAt, load, close, markSaved }
}

export function useResumeUpdaters() {
  const updateContent = useResumeStore((s) => s.updateContent)
  const updateMetadata = useResumeStore((s) => s.updateMetadata)
  const updateDoc = useResumeStore((s) => s.updateDoc)
  const setTitle = useResumeStore((s) => s.setTitle)
  const setJobDescription = useResumeStore((s) => s.setJobDescription)
  const applyTemplate = useResumeStore((s) => s.applyTemplate)
  const replaceDoc = useResumeStore((s) => s.replaceDoc)
  return {
    updateContent,
    updateMetadata,
    updateDoc,
    setTitle,
    setJobDescription,
    applyTemplate,
    replaceDoc,
  }
}

export function useResumeHistory() {
  const undo = () => useResumeStore.temporal.getState().undo()
  const redo = () => useResumeStore.temporal.getState().redo()
  const clear = () => useResumeStore.temporal.getState().clear()
  const past = useStore(useResumeStore.temporal, (s) => s.pastStates.length)
  const future = useStore(useResumeStore.temporal, (s) => s.futureStates.length)
  const canUndo = past > 0
  const canRedo = future > 0
  return { undo, redo, clear, past, future, canUndo, canRedo }
}
