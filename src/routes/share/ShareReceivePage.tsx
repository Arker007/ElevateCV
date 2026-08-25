/**
 * Receives a secure share LINK (/r#<payload>). The résumé rides entirely in the
 * URL fragment, which the browser never sends to a server. Encrypted links ask
 * for the passphrase and decrypt on-device; the result is saved as a new local
 * résumé. Nothing is ever uploaded.
 */
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, AlertTriangle, Lock } from 'lucide-react'
import { AntSpin } from '@/shared/ui/AntSpin'
import { decodeShare, isEncryptedPayload } from '@/features/share/share'
import { ResumeDocumentSchema } from '@/core/types/document'
import { sanitizeImportedImage } from '@/features/export/io'
import { saveDoc } from '@/features/storage/storage'
import { useAppStore } from '@/core/store/useAppStore'
import { uid } from '@/shared/utils'

export function ShareReceivePage() {
  const navigate = useNavigate()
  const [phase, setPhase] = useState<'loading' | 'passphrase' | 'error'>('loading')
  const [pass, setPass] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const payloadRef = useRef('')

  const openDoc = async (payload: string, passphrase?: string) => {
    const raw = await decodeShare(payload, passphrase)
    const parsed = ResumeDocumentSchema.safeParse(raw)
    if (!parsed.success) throw new Error('This link is not a valid resume.')
    const doc = parsed.data
    doc.id = uid()
    doc.title = doc.title ? `${doc.title} (shared)` : 'Shared resume'
    doc.createdAt = Date.now()
    doc.updatedAt = Date.now()
    doc.content.basics.image = await sanitizeImportedImage(doc.content.basics.image)
    for (const list of [doc.content.work, doc.content.education, doc.content.volunteer]) {
      for (const it of list as { logo?: string }[]) if (it.logo) it.logo = await sanitizeImportedImage(it.logo)
    }
    await saveDoc(doc)
    await useAppStore.getState().refreshLibrary()
    useAppStore.getState().toast('Shared resume opened — saved on this device.', 'success')
    navigate(`/resume/${doc.id}`, { replace: true })
  }

  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    document.getElementById('boot-splash')?.remove()
    const payload = window.location.hash.replace(/^#/, '')
    payloadRef.current = payload
    if (!payload) {
      setError('This share link is empty.')
      setPhase('error')
      return
    }
    if (isEncryptedPayload(payload)) {
      setPhase('passphrase')
      return
    }
    openDoc(payload).catch((e) => {
      setError(e instanceof Error ? e.message : 'Could not open this link.')
      setPhase('error')
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await openDoc(payloadRef.current, pass)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open this link.')
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-white dark:bg-[#141414] p-6 text-[#000000e0] dark:text-[#ffffffd9] font-sans">
      {phase === 'passphrase' ? (
        <div className="w-full max-w-sm rounded-lg border border-[#f0f0f0] dark:border-[#303030] bg-white dark:bg-[#1f1f1f] p-6 shadow-[0_6px_16px_0_rgba(0,0,0,0.08)]">
          <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-[#000000e0] dark:text-[#ffffffd9]">
            <Lock className="h-4 w-4 text-[#1677ff]" /> Encrypted resume
          </div>
          <p className="mb-4 flex items-start gap-1.5 text-xs leading-relaxed text-[#00000073] dark:text-[#ffffff73]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#52c41a]" /> Enter the passphrase the sender gave you. It’s decrypted here on your device — never uploaded.
          </p>
          <input
            type="text"
            value={pass}
            autoFocus
            onChange={(e) => { setPass(e.target.value); setError('') }}
            onKeyDown={(e) => { if (e.key === 'Enter' && pass) submit() }}
            placeholder="Passphrase"
            className="h-9 w-full rounded border border-[#d9d9d9] dark:border-[#424242] bg-white dark:bg-[#141414] px-3 font-mono text-xs text-[#000000e0] dark:text-[#ffffffd9] focus:border-[#1677ff] focus:outline-none focus:ring-2 focus:ring-[#1677ff]/20"
            autoComplete="off"
            spellCheck={false}
          />
          {error && <p className="mt-2 text-xs text-[#ff4d4f]">{error}</p>}
          <button
            className="mt-4 inline-flex w-full items-center justify-center rounded bg-[#1677ff] hover:bg-[#4096ff] px-4 py-2 text-xs font-medium text-white shadow-sm transition disabled:opacity-50"
            onClick={submit}
            disabled={busy || !pass}
          >
            {busy ? 'Decrypting…' : 'Open resume'}
          </button>
        </div>
      ) : phase === 'error' ? (
        <div className="max-w-sm text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-[#faad14]" />
          <p className="mt-3 text-sm font-medium text-[#000000e0] dark:text-[#ffffffd9]">{error}</p>
          <button
            className="mt-4 inline-flex items-center justify-center rounded bg-[#1677ff] hover:bg-[#4096ff] px-4 py-1.5 text-xs font-medium text-white shadow-sm transition"
            onClick={() => navigate('/app')}
          >
            Go to my resumes
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center text-center p-6">
          <AntSpin size="large" />
          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-[#00000073] dark:text-[#ffffff73]">
            <ShieldCheck className="h-4 w-4 text-[#52c41a]" /> Opening private resume — decrypted on your device.
          </p>
        </div>
      )}
    </div>
  )
}

// Backwards compatibility alias
export const ShareReceive = ShareReceivePage
