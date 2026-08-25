import { useState } from 'react'
import { Modal, Input, Button, Space } from 'antd'
import { DownloadOutlined, FileTextOutlined, FileDoneOutlined } from '@ant-design/icons'
import type { ResumeDocument } from '@/core/types/document'
import { useResumeDoc, useEditorExportState, useAppToasts } from '@/hooks'
import { resumeFileBase } from '@/shared/utils'
import { exportDocumentJson } from '@/features/export/io'

/** Formats that download silently (PDF uses the browser's Save-as-PDF directly). */
export type ExportFormat = 'docx' | 'json'

const META: Record<ExportFormat, { label: string; ext: string; hint: string }> = {
  docx: { label: 'Download Word Document', ext: 'docx', hint: 'An editable, ATS-friendly .docx that mirrors your template.' },
  json: { label: 'Export JSON Resume', ext: 'json', hint: 'Portable data you can re-import anytime (JSON Resume schema).' },
}

export function ExportDialog({ fmt, doc, onClose }: { fmt: ExportFormat; doc: ResumeDocument; onClose: () => void }) {
  const { toast } = useAppToasts()
  const { doc: resumeDoc } = useResumeDoc()
  const { onePageScale } = useEditorExportState()
  const [name, setName] = useState(resumeFileBase(doc.content.basics.name, doc.title))
  const [busy, setBusy] = useState(false)
  const meta = META[fmt]
  const fileName = `${name.trim() || 'resume'}.${meta.ext}`

  const download = async () => {
    if (busy) return
    setBusy(true)
    try {
      const d = resumeDoc ?? doc
      if (fmt === 'json') {
        exportDocumentJson(d, fileName)
      } else {
        const { exportDocumentDocx } = await import('@/features/export/docx')
        // Match the .docx to the same one-page fit the preview/PDF settled on.
        const scale = d.metadata.page.autoFit ? onePageScale : 1
        await exportDocumentDocx(d, fileName, scale)
      }
      toast(`Downloaded ${fileName}`, 'success')
      onClose()
    } catch {
      toast('Could not export — please try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={true}
      onCancel={() => !busy && onClose()}
      footer={null}
      title={
        <div className="flex items-center gap-2">
          {fmt === 'docx' ? <FileTextOutlined className="text-primary" /> : <FileDoneOutlined className="text-primary" />}
          <span>{meta.label}</span>
        </div>
      }
      width={440}
      centered
    >
      <div className="space-y-4 pt-2">
        <p className="text-xs text-muted-foreground leading-relaxed">{meta.hint}</p>

        <div>
          <label className="text-xs font-semibold text-muted-foreground block mb-1.5" htmlFor="export-filename">
            File Name
          </label>
          <Input
            id="export-filename"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onPressEnter={download}
            addonAfter={`.${meta.ext}`}
          />
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Saves directly to your browser's default downloads directory.
          </p>
        </div>

        <div className="mt-5 flex justify-end gap-2 pt-2 border-t border-border">
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={download}
            loading={busy}
          >
            {busy ? 'Preparing File…' : 'Download Now'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

