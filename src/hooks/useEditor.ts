import { useEditorStore, type CopiedStyle, type LeftTab } from '@/core/store/useEditorStore'

export function useEditorTab() {
  const leftTab = useEditorStore((s) => s.leftTab)
  const leftOpen = useEditorStore((s) => s.leftOpen)
  const setLeftTab = useEditorStore((s) => s.setLeftTab)
  const toggleLeft = useEditorStore((s) => s.toggleLeft)
  const setLeftOpen = useEditorStore((s) => s.setLeftOpen)
  return { leftTab, leftOpen, setLeftTab, toggleLeft, setLeftOpen }
}

export function useEditorSection() {
  const activeSection = useEditorStore((s) => s.activeSection)
  const setActiveSection = useEditorStore((s) => s.setActiveSection)
  const focusItem = useEditorStore((s) => s.focusItem)
  const setFocusItem = useEditorStore((s) => s.setFocusItem)
  return { activeSection, setActiveSection, focusItem, setFocusItem }
}

export function useEditorZoom() {
  const zoom = useEditorStore((s) => s.zoom)
  const autoFit = useEditorStore((s) => s.autoFit)
  const setZoom = useEditorStore((s) => s.setZoom)
  const zoomIn = useEditorStore((s) => s.zoomIn)
  const zoomOut = useEditorStore((s) => s.zoomOut)
  const resetZoom = useEditorStore((s) => s.resetZoom)
  const setAutoFit = useEditorStore((s) => s.setAutoFit)
  return { zoom, autoFit, setZoom, zoomIn, zoomOut, resetZoom, setAutoFit }
}

export function useEditorPreviewSettings() {
  const atsView = useEditorStore((s) => s.atsView)
  const previewExact = useEditorStore((s) => s.previewExact)
  const focusMode = useEditorStore((s) => s.focusMode)
  const skimView = useEditorStore((s) => s.skimView)
  const highlightKeywords = useEditorStore((s) => s.highlightKeywords)
  const setAtsView = useEditorStore((s) => s.setAtsView)
  const setPreviewExact = useEditorStore((s) => s.setPreviewExact)
  const setFocusMode = useEditorStore((s) => s.setFocusMode)
  const setSkimView = useEditorStore((s) => s.setSkimView)
  const setHighlightKeywords = useEditorStore((s) => s.setHighlightKeywords)
  return {
    atsView,
    previewExact,
    focusMode,
    skimView,
    highlightKeywords,
    setAtsView,
    setPreviewExact,
    setFocusMode,
    setSkimView,
    setHighlightKeywords,
  }
}

export function useEditorClipboard() {
  const copiedStyle = useEditorStore((s) => s.copiedStyle)
  const setCopiedStyle = useEditorStore((s) => s.setCopiedStyle)
  return { copiedStyle, setCopiedStyle }
}

export function useEditorExportState() {
  const pdfExporting = useEditorStore((s) => s.pdfExporting)
  const setPdfExporting = useEditorStore((s) => s.setPdfExporting)
  const onePageScale = useEditorStore((s) => s.onePageScale)
  const setOnePageScale = useEditorStore((s) => s.setOnePageScale)
  return { pdfExporting, setPdfExporting, onePageScale, setOnePageScale }
}
