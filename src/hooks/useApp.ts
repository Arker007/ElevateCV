import { useAppStore, type Toast } from '@/core/store/useAppStore'
import type { AppSettings } from '@/features/storage/storage'

export interface AppLibraryHook {
  library: typeof useAppStore extends any ? any : never // Avoid typescript circular/inference lag if any
  libraryLoaded: boolean
  refreshLibrary: () => Promise<void>
}

export function useAppLibrary() {
  const library = useAppStore((s) => s.library)
  const libraryLoaded = useAppStore((s) => s.libraryLoaded)
  const refreshLibrary = useAppStore((s) => s.refreshLibrary)
  return { library, libraryLoaded, refreshLibrary }
}

export function useAppSettings() {
  const settings = useAppStore((s) => s.settings)
  const settingsLoaded = useAppStore((s) => s.settingsLoaded)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const init = useAppStore((s) => s.init)
  return { settings, settingsLoaded, updateSettings, init }
}

export function useAppToasts() {
  const toasts = useAppStore((s) => s.toasts)
  const toast = useAppStore((s) => s.toast)
  const dismissToast = useAppStore((s) => s.dismissToast)
  return { toasts, toast, dismissToast }
}
