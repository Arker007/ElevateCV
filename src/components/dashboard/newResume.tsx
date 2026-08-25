/**
 * Shared "create a resume" plumbing used by both the explainer homepage (/) and
 * the dashboard (/app): the create/import actions (which navigate straight into
 * the editor) and the Blank-vs-Example chooser modal.
 */
import { useState, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Modal, Button, Input } from 'antd'
import { FileText, FilePlus2, FileUp, Sparkles, X, Code2, Copy, Check, ClipboardPaste } from 'lucide-react'
import { useAppStore } from '@/core/store/useAppStore'
import { useResumeStore } from '@/core/store/useResumeStore'
import { createDocument, ensureIds } from '@/data/defaults'
import { applyTemplateToMetadata } from '@/features/templates/templateApply'
import { getTemplate } from '@/templates/registry'
import { saveDoc } from '@/features/storage/storage'
import { importDocumentFromFile, importDocumentFromText } from '@/features/export/io'
import { SAMPLES, type SamplePersona } from '@/data/samples'
import { PreviewThumb } from '@/components/preview/PreviewThumb'
import { HoverZoom } from '@/components/preview/HoverZoom'
import type { ResumeContent } from '@/core/types/document'
import { ParsingProgressModal, type ParsingProgressState } from './ParsingProgressModal'

/** Create/import a resume and land the user in the editor. */
export function useResumeActions() {
  const navigate = useNavigate()
  const refreshLibrary = useAppStore((s) => s.refreshLibrary)
  const toast = useAppStore((s) => s.toast)

  const [parsingState, setParsingState] = useState<ParsingProgressState>({
    isOpen: false,
    mode: 'ai',
    fileName: '',
    currentStep: 1,
    stepText: '',
    percent: 0,
  })

  const create = async (sample: boolean, templateId?: string, content?: ResumeContent, tweak?: (m: import('@/core/types/metadata').Metadata) => void) => {
    const doc = createDocument({ sample: sample || !!content, content })
    if (templateId) doc.metadata = applyTemplateToMetadata(doc.metadata, getTemplate(templateId).defaults, doc.content)
    tweak?.(doc.metadata)
    await saveDoc(doc)
    await refreshLibrary()
    if (!sample && !content && !templateId) {
      try {
        sessionStorage.setItem('elevatecv:pick-design', doc.id)
      } catch {
        /* private mode — skip the nudge */
      }
    }
    useResumeStore.getState().load(doc)
    navigate(`/resume/${doc.id}`)
  }

  const importFile = async (file?: File) => {
    if (!file) return
    try {
      const doc = await importDocumentFromFile(file)
      await saveDoc(doc)
      await refreshLibrary()
      toast('Resume imported', 'success')
      useResumeStore.getState().load(doc)
      navigate(`/resume/${doc.id}`)
    } catch (e) {
      console.error(e)
      toast('Could not import that file. Expecting JSON Resume format.', 'error')
    }
  }

  const importJsonText = async (text: string) => {
    if (!text.trim()) return
    try {
      const doc = await importDocumentFromText(text)
      await saveDoc(doc)
      await refreshLibrary()
      toast('Resume imported successfully from JSON', 'success')
      useResumeStore.getState().load(doc)
      navigate(`/resume/${doc.id}`)
    } catch (e: any) {
      console.error(e)
      toast(e.message || 'Could not import JSON content. Expecting JSON Resume format.', 'error')
    }
  }

  /** Import an existing PDF résumé with optional AI enhancement */
  const importPdf = async (file?: File, mode: 'ai' | 'local' = 'ai') => {
    if (!file) return

    setParsingState({
      isOpen: true,
      mode,
      fileName: file.name,
      currentStep: 1,
      stepText: mode === 'ai' ? 'Analyzing PDF layout graph...' : 'Extracting PDF structure...',
      percent: 15,
      error: undefined,
    })

    if (mode === 'ai') {
      try {
        // Step 1: Layout graph
        let pdfText: string | undefined = undefined
        try {
          const { buildLayoutGraph } = await import('@/features/import/layoutGraph')
          const graph = await buildLayoutGraph(file, { ocr: true })
          if (graph && graph.lines.length) {
            pdfText = graph.lines.map((l) => l.text).join('\n')
          }
        } catch {
          /* skip */
        }

        // Step 2: Encoding Data
        setParsingState((prev) => ({
          ...prev,
          currentStep: 2,
          stepText: 'Encoding PDF bytes for Gemini 3.6 Flash...',
          percent: 40,
        }))

        const fileBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => {
            const res = reader.result as string
            resolve(res.substring(res.indexOf(',') + 1))
          }
          reader.onerror = reject
          reader.readAsDataURL(file)
        })

        // Step 3: Sending to Gemini AI
        setParsingState((prev) => ({
          ...prev,
          currentStep: 3,
          stepText: 'Gemini AI analyzing experience & skills...',
          percent: 65,
        }))

        const res = await fetch('/api/parse-resume-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pdfText,
            fileBase64,
            mimeType: file.type || 'application/pdf',
          }),
        })

        const json = await res.json()

        // Step 4: Structuring & Finalizing
        setParsingState((prev) => ({
          ...prev,
          currentStep: 4,
          stepText: 'Structuring ATS schema & custom sections...',
          percent: 90,
        }))

        if (json.success && json.data?.content) {
          const aiContent = json.data.content as ResumeContent
          ensureIds(aiContent)
          const aiHeadings = json.data.headings || {}
          const name = aiContent.basics?.name?.trim()
          const doc = createDocument({
            content: aiContent,
            sample: true,
            title: name ? `${name} — Resume` : 'Imported resume (AI)',
          })
          if (aiHeadings && Object.keys(aiHeadings).length > 0) {
            doc.metadata.layout.headings = {
              ...doc.metadata.layout.headings,
              ...aiHeadings,
            }
          }
          await saveDoc(doc)
          await refreshLibrary()

          setParsingState((prev) => ({
            ...prev,
            currentStep: 4,
            stepText: 'Parse Complete! Opening resume editor...',
            percent: 100,
          }))

          toast('Parsed perfectly with Gemini AI!', 'success')
          useResumeStore.getState().load(doc)
          setTimeout(() => {
            setParsingState((prev) => ({ ...prev, isOpen: false }))
            navigate(`/resume/${doc.id}`)
          }, 150)
          return
        } else if (json.error) {
          toast(`AI parse unavailable: ${json.error}. Switching to local parser…`, 'info')
        }
      } catch (err: any) {
        console.warn('AI parsing failed, falling back to local parser:', err)
        toast('AI parsing fallback to local parser…', 'info')
      }
    }

    // Local parser path
    setParsingState({
      isOpen: true,
      mode: 'local',
      fileName: file.name,
      currentStep: 1,
      stepText: 'Reading PDF document pages & typography...',
      percent: 20,
      error: undefined,
    })

    try {
      const { importResumeFromPdf } = await import('@/features/import')

      setParsingState((prev) => ({
        ...prev,
        currentStep: 2,
        stepText: 'Graphing columns & section boundaries...',
        percent: 45,
      }))

      const { content, meta } = await importResumeFromPdf(file, {
        onOcrProgress: () => {
          setParsingState((prev) => ({
            ...prev,
            currentStep: 3,
            stepText: 'Running on-device OCR on scanned page text...',
            percent: 65,
          }))
        },
      })

      setParsingState((prev) => ({
        ...prev,
        currentStep: 4,
        stepText: 'Categorizing experience, skills & headings...',
        percent: 85,
      }))

      const empty = !content.basics.name && !content.basics.email && !(content.work?.length) && !(content.education?.length) && !(content.skills?.length)
      if (meta.chars < 30 || empty) {
        const errorMsg = meta.ocrEngineFailed
          ? "The on-device text-recognition engine couldn't start. Reload the page and try again."
          : "Couldn't read this PDF cleanly. Try a sharper scan or a text-based PDF."
        setParsingState((prev) => ({
          ...prev,
          error: errorMsg,
        }))
        toast(errorMsg, 'error')
        return
      }

      const name = content.basics.name?.trim()
      const doc = createDocument({
        content,
        sample: true,
        title: name ? `${name} — Resume` : 'Imported resume',
      })
      if (meta.headings && Object.keys(meta.headings).length > 0) {
        doc.metadata.layout.headings = {
          ...doc.metadata.layout.headings,
          ...meta.headings,
        }
      }
      await saveDoc(doc)
      await refreshLibrary()

      setParsingState((prev) => ({
        ...prev,
        currentStep: 4,
        stepText: 'Parse Complete! Opening resume editor...',
        percent: 100,
      }))

      toast(meta.ocrPages.length ? 'Imported via OCR — review fields' : 'Imported from PDF — review fields', 'success')
      setTimeout(() => {
        setParsingState((prev) => ({ ...prev, isOpen: false }))
        navigate(`/resume/${doc.id}`)
      }, 600)
    } catch (e: any) {
      console.error(e)
      setParsingState((prev) => ({
        ...prev,
        error: e.message || 'Could not read that PDF. Please try another file.',
      }))
      toast('Could not read that PDF. Please try another file.', 'error')
    }
  }

  const parsingModal = (
    <ParsingProgressModal
      state={parsingState}
      onClose={() => setParsingState((s) => ({ ...s, isOpen: false }))}
    />
  )

  return { create, importFile, importJsonText, importPdf, parsingState, parsingModal }
}

const EXAMPLE_JSON_TEMPLATE = JSON.stringify(
  {
    heading: {
      name: 'Full Name',
      email: 'email@example.com',
      phone: '+1 (555) 000-0000',
      url: 'https://linkedin.com/in/username',
      label: 'Professional Title / Target Role',
      location: 'City, State, Country',
      summary:
        'A brief summary highlighting your experience, skills, and career goals.',
    },
    sections: [
      {
        title: 'Section Title (e.g., Experience)',
        category: 'work',
        content: [
          {
            name: 'Company Name',
            position: 'Job Title',
            startDate: 'YYYY-MM',
            endDate: 'YYYY-MM or Present',
            location: 'City, State',
            summary: 'Short overview of role responsibilities.',
            highlights: [
              'Achievement or responsibility bullet point 1.',
              'Achievement or responsibility bullet point 2.',
            ],
          },
        ],
      },
      {
        title: 'Education',
        category: 'education',
        content: [
          {
            institution: 'University / Institution Name',
            studyType: 'Degree Type (e.g., Master of Science)',
            area: 'Field of Study',
            startDate: 'YYYY',
            endDate: 'YYYY',
            location: 'City, State',
            score: 'CGPA / Percentage',
          },
        ],
      },
      {
        title: 'Technical Skills',
        category: 'skills',
        content: [
          {
            name: 'Skill Category',
            keywords: ['Skill 1', 'Skill 2', 'Skill 3'],
          },
        ],
      },
      {
        title: 'Projects',
        category: 'projects',
        content: [
          {
            name: 'Project Name',
            type: 'Project Type / Context',
            highlights: [
              'Key accomplishment or technology used.',
              'Outcome or methodology.',
            ],
          },
        ],
      },
      {
        title: 'Certifications',
        category: 'certifications',
        content: [
          {
            name: 'Certification Name',
            issuer: 'Issuing Organization',
            summary: 'Additional description if needed',
          },
        ],
      },
      {
        title: 'Languages',
        category: 'languages',
        content: [
          {
            language: 'Language 1',
          },
          {
            language: 'Language 2',
          },
        ],
      },
    ],
    styling: {
      template: 'modern',
      theme: {
        primary: '#3b82f6',
      },
      typography: {
        font: 'Inter',
      },
    },
  },
  null,
  2
)

const PARSER_PROMPT_TEMPLATE = `You are an expert resume parser. Your task is to extract all structured data from the provided image or PDF of a resume and convert it accurately into the specified JSON format.

### Instructions:
1. **Preserve Section Order & Titles**: Extract all sections exactly as they appear in the original document (e.g., Education, Experience, Technical Skills, Projects, Certifications, Languages, Declaration, etc.).
2. **Do Not Merge Sections**: Keep separate categories distinct. For example, do not merge "Instruments" into "Technical Skills" if they are separate headings in the document.
3. **Completeness**: Include all bullet points, dates, locations, scores, and text details without summarizing or omitting information.
4. **Valid JSON Output**: Output strictly valid JSON without preambles, introductory text, or explanations outside the JSON block.

### Target JSON Schema:

\`\`\`json
{
  "heading": {
    "name": "Full Name",
    "email": "email@example.com",
    "phone": "Phone Number",
    "url": "LinkedIn/Portfolio URL",
    "label": "Professional Title / Tagline",
    "location": "City, State, Country",
    "summary": "Professional Summary or Profile text"
  },
  "sections": [
    {
      "title": "Exact Title from Resume",
      "category": "work | education | skills | projects | certifications | languages | declaration | custom",
      "content": [
        /* Array of objects containing the extracted section data (e.g., company details, school details, skill groups, project details, etc.) */
        /* Use standard keys like "name", "position", "institution", "studyType", "area", "startDate", "endDate", "location", "score", "highlights", "keywords", "language", "text", etc. */
      ]
    }
  ],
  "styling": {
    "template": "modern",
    "theme": {
      "primary": "#3b82f6"
    },
    "typography": {
      "font": "Inter"
    }
  }
}
\`\`\``

export function NewResumeModal({
  onBlank,
  onExample,
  onImport,
  onImportPdf,
  onImportJsonText,
  onClose,
}: {
  onBlank: () => void
  onExample: () => void
  onImport: () => void
  onImportPdf?: (mode?: 'ai' | 'local') => void
  onImportJsonText?: (text: string) => void
  onClose: () => void
}) {
  const [showPaste, setShowPaste] = useState(false)
  const [pastedJson, setPastedJson] = useState('')
  const [error, setError] = useState('')
  const [copiedJson, setCopiedJson] = useState(false)
  const [copiedPrompt, setCopiedPrompt] = useState(false)
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null)

  const handleCopyExample = async () => {
    try {
      await navigator.clipboard.writeText(EXAMPLE_JSON_TEMPLATE)
      setCopiedJson(true)
      setTimeout(() => setCopiedJson(false), 2000)
    } catch {
      /* fallback */
    }
  }

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(PARSER_PROMPT_TEMPLATE)
      setCopiedPrompt(true)
      setTimeout(() => setCopiedPrompt(false), 2000)
    } catch {
      /* fallback */
    }
  }

  const handlePasteCode = async () => {
    setError('')
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const text = await navigator.clipboard.readText()
        if (text && text.trim()) {
          try {
            JSON.parse(text)
            setPastedJson(text)
            setError('')
            return
          } catch (err: any) {
            setPastedJson(text)
            setError('Invalid JSON in clipboard: ' + (err?.message || 'Syntax error'))
            return
          }
        } else {
          setError('Clipboard is empty. Copy valid JSON code first.')
          return
        }
      }
    } catch {
      /* readText blocked by browser permissions policy / iframe sandbox */
    }

    // Fallback: Focus the text area immediately for keyboard paste (Ctrl+V / ⌘V)
    if (textAreaRef.current) {
      textAreaRef.current.focus()
    }
    setError('Browser clipboard access blocked. Text box is focused — press Ctrl+V (or ⌘V) to paste.')
  }

  if (showPaste) {
    return (
      <Modal
        open={true}
        onCancel={() => {
          setShowPaste(false)
          setError('')
        }}
        footer={null}
        title="Paste JSON Resume"
        width={560}
        centered
      >
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Paste raw JSON Resume code below.
            </p>
            <div className="flex items-center gap-1">
              <Button
                size="small"
                type="link"
                className="flex items-center gap-1 text-xs"
                onClick={handleCopyPrompt}
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied Prompt
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" /> Copy Prompt
                  </>
                )}
              </Button>
              <span className="text-muted-foreground/40 text-xs">|</span>
              <Button
                size="small"
                type="link"
                className="flex items-center gap-1 text-xs"
                onClick={handleCopyExample}
              >
                {copiedJson ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy JSON
                  </>
                )}
              </Button>
              <span className="text-muted-foreground/40 text-xs">|</span>
              <Button
                size="small"
                type="link"
                className="flex items-center gap-1 text-xs"
                onClick={handlePasteCode}
              >
                <ClipboardPaste className="h-3.5 w-3.5" /> Paste Code
              </Button>
            </div>
          </div>

          <Input.TextArea
            ref={textAreaRef as any}
            rows={10}
            className="font-mono text-xs"
            placeholder={`{\n  "basics": {\n    "name": "Jane Doe",\n    "email": "jane@example.com"\n  }\n}`}
            value={pastedJson}
            onChange={(e) => {
              setPastedJson(e.target.value)
              if (error) setError('')
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData('text')
              if (text && text.trim()) {
                try {
                  JSON.parse(text)
                  setError('')
                } catch (err: any) {
                  setError('Invalid JSON: ' + (err?.message || 'Syntax error'))
                }
              }
            }}
          />

          {error && <div className="text-xs text-red-500">{error}</div>}

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              onClick={() => {
                setShowPaste(false)
                setPastedJson('')
                setError('')
              }}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              onClick={() => {
                try {
                  JSON.parse(pastedJson)
                  if (onImportJsonText) {
                    onImportJsonText(pastedJson)
                    onClose()
                  }
                } catch (err: any) {
                  setError('Invalid JSON: ' + err.message)
                }
              }}
            >
              Import JSON
            </Button>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      open={true}
      onCancel={onClose}
      footer={null}
      title="Create a Resume"
      width={520}
      centered
    >
      <div className="space-y-4 pt-2">
        <p className="text-sm text-muted-foreground">
          Start from a clean slate, or pick a filled-in persona to edit.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            onClick={onBlank}
            className="group flex flex-col items-start gap-2.5 rounded-xl border border-primary/40 bg-primary/5 p-4 text-left transition hover:-translate-y-0.5 hover:border-primary hover:shadow-xs cursor-pointer"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white shadow-xs">
              <FilePlus2 className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold text-foreground">Blank Resume</span>
            <span className="text-xs text-muted-foreground leading-relaxed">
              A clean slate ready to fill in with your details.
            </span>
          </button>

          <button
            onClick={onExample}
            className="group flex flex-col items-start gap-2.5 rounded-xl border border-border bg-surface p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-xs cursor-pointer"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-foreground">
              <FileText className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold text-foreground">From Example</span>
            <span className="text-xs text-muted-foreground leading-relaxed">
              A complete, polished resume — swap in your info.
            </span>
          </button>
        </div>

        {onImportPdf && (
          <div className="space-y-2 pt-2 border-t border-border">
            <Button
              type="primary"
              ghost
              block
              icon={<Sparkles className="h-4 w-4 text-amber-500 animate-pulse" />}
              onClick={() => onImportPdf('ai')}
              className="h-10 font-medium"
            >
              Import PDF with AI Parser (Gemini)
            </Button>
            <Button
              block
              icon={<FileUp className="h-4 w-4" />}
              onClick={() => onImportPdf('local')}
              className="h-9 text-xs"
            >
              Fast Local PDF Import
            </Button>
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <Button
            type="dashed"
            block
            icon={<FileUp className="h-3.5 w-3.5" />}
            onClick={onImport}
            className="text-xs"
          >
            Import JSON File
          </Button>
          {onImportJsonText && (
            <Button
              type="dashed"
              block
              icon={<Code2 className="h-3.5 w-3.5" />}
              onClick={() => setShowPaste(true)}
              className="text-xs"
            >
              Paste JSON Code
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}

/**
 * Persona picker for "Start with an example" — shows a few believable, varied
 * resumes rendered live in flattering templates.
 */
export function SamplePicker({ onPick, onClose }: { onPick: (p: SamplePersona) => void; onClose: () => void }) {
  const docs = useMemo(
    () =>
      SAMPLES.map((s) => {
        const doc = createDocument({ sample: true, content: s.content, title: s.name })
        doc.metadata = applyTemplateToMetadata(doc.metadata, getTemplate(s.template).defaults, doc.content)
        s.tweaks?.(doc.metadata)
        return { persona: s, doc }
      }),
    []
  )

  return (
    <Modal
      open={true}
      onCancel={onClose}
      footer={null}
      title="Pick a Starting Example"
      width={900}
      centered
    >
      <div className="space-y-4 pt-1">
        <p className="text-sm text-muted-foreground">
          A complete, realistic resume to learn from — swap in your details, switch templates anytime.
        </p>

        <div className="grid grid-cols-1 gap-4 overflow-y-auto max-h-[65vh] p-1 sm:grid-cols-2 lg:grid-cols-4">
          {docs.map(({ persona, doc }) => (
            <HoverZoom key={persona.id} doc={doc} label={`${persona.role} example`}>
              <button
                onClick={() => onPick(persona)}
                className="group flex flex-col overflow-hidden rounded-xl border border-border bg-white text-left shadow-xs transition-all hover:-translate-y-1 hover:border-primary hover:shadow-md cursor-pointer w-full"
                title={`Start from the ${persona.role} example`}
              >
                <div className="aspect-[210/297] overflow-hidden border-b border-border bg-white">
                  <PreviewThumb doc={doc} width={210} />
                </div>
                <div className="p-3 bg-surface">
                  <div className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                    {persona.role}
                  </div>
                  <div className="mt-1 text-xs leading-relaxed text-muted-foreground line-clamp-2">
                    {persona.blurb}
                  </div>
                </div>
              </button>
            </HoverZoom>
          ))}
        </div>
      </div>
    </Modal>
  )
}
