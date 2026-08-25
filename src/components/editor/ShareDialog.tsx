import { useEffect, useMemo, useState } from 'react'
import { Modal, Button, Input, Progress, Alert, Space, Tooltip } from 'antd'
import {
  CopyOutlined,
  CheckOutlined,
  ShareAltOutlined,
  LockOutlined,
  ReloadOutlined,
  LinkOutlined,
  SafetyCertificateOutlined,
  MessageOutlined,
} from '@ant-design/icons'
import type { ResumeDocument } from '@/core/types/document'
import { useResumeDoc } from '@/hooks'
import { buildShareLink, generatePassphrase, passphraseStrength, type ShareLink } from '@/features/share/share'

export function ShareDialog({ doc }: { doc: ResumeDocument }) {
  const { doc: resumeDoc } = useResumeDoc()
  const [open, setOpen] = useState(false)
  const [pass, setPass] = useState('')
  const [link, setLink] = useState<ShareLink | null>(null)
  const [copied, setCopied] = useState(false)
  const [passCopied, setPassCopied] = useState(false)
  const [building, setBuilding] = useState(false)

  useEffect(() => {
    const onOpen = () => {
      setOpen(true)
      setCopied(false)
      setPassCopied(false)
      setLink(null)
      setPass(generatePassphrase())
    }
    window.addEventListener('elevatecv:open-share', onOpen)
    return () => window.removeEventListener('elevatecv:open-share', onOpen)
  }, [])

  const strength = useMemo(() => passphraseStrength(pass), [pass])
  if (!open) return null

  const create = async () => {
    setBuilding(true)
    setCopied(false)
    try {
      const d = resumeDoc ?? doc
      setLink(await buildShareLink(d, window.location.origin, pass))
    } finally {
      setBuilding(false)
    }
  }

  const copyLink = async () => {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link.url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* blocked */
    }
  }

  const copyPass = async () => {
    try {
      await navigator.clipboard.writeText(pass)
      setPassCopied(true)
      setTimeout(() => setPassCopied(false), 1500)
    } catch {
      /* blocked */
    }
  }

  const nativeShare = async () => {
    if (!link) return
    const nav = navigator as Navigator & { share?: (d: unknown) => Promise<void> }
    if (nav.share) {
      try {
        await nav.share({
          title: `${doc.content.basics.name || 'My'} resume`,
          text: 'Here is my resume (password-protected — I’ll send the passphrase separately):',
          url: link.url,
        })
      } catch {
        /* cancelled */
      }
    } else {
      copyLink()
    }
  }

  const whatsapp = () => {
    if (!link) return
    window.open(`https://wa.me/?text=${encodeURIComponent(`My resume (password-protected): ${link.url}`)}`, '_blank', 'noopener')
  }

  const progressColor =
    strength.score <= 1 ? '#ff4d4f' : strength.score === 2 ? '#faad14' : strength.score === 3 ? '#52c41a' : '#389e0d'

  return (
    <Modal
      open={open}
      onCancel={() => setOpen(false)}
      footer={null}
      title={
        <div className="flex items-center gap-2">
          <LockOutlined className="text-primary" />
          <span>Share an Encrypted Link</span>
        </div>
      }
      width={480}
      centered
    >
      <div className="space-y-4 pt-2">
        <Alert
          message="AES-256 Client-Side Encryption"
          description="Your resume data is encrypted directly inside the URL hash fragment and never stored on any server. The passphrase is never in the link."
          type="success"
          showIcon
          icon={<SafetyCertificateOutlined />}
          className="text-xs"
        />

        {/* Passphrase */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
            Passphrase
          </label>
          <div className="flex items-center gap-2">
            <Input
              value={pass}
              onChange={(e) => {
                setPass(e.target.value)
                setLink(null)
              }}
              placeholder="8+ characters"
              className="font-mono text-xs"
              autoComplete="off"
            />
            <Tooltip title="Generate random passphrase">
              <Button
                icon={<ReloadOutlined />}
                onClick={() => {
                  setPass(generatePassphrase())
                  setLink(null)
                }}
              />
            </Tooltip>
            <Tooltip title={passCopied ? 'Copied!' : 'Copy passphrase'}>
              <Button
                icon={passCopied ? <CheckOutlined className="text-emerald-500" /> : <CopyOutlined />}
                onClick={copyPass}
              />
            </Tooltip>
          </div>

          <div className="mt-2 flex items-center justify-between gap-3">
            <div className="flex-1">
              <Progress
                percent={strength.score * 25}
                showInfo={false}
                strokeColor={progressColor}
                size="small"
              />
            </div>
            <span className="text-[11px] text-muted-foreground font-medium">{strength.label}</span>
          </div>
        </div>

        {!link ? (
          <Button
            type="primary"
            block
            onClick={create}
            loading={building}
            disabled={pass.length < 8}
            className="mt-2"
          >
            {building ? 'Encrypting Payload…' : 'Generate Encrypted Link'}
          </Button>
        ) : (
          <div className="space-y-3 pt-2 border-t border-border">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                Encrypted Link
              </label>
              <div className="flex items-center gap-2">
                <Input readOnly value={link.url} className="text-xs" onFocus={(e) => e.target.select()} />
                <Tooltip title={copied ? 'Copied!' : 'Copy Link'}>
                  <Button
                    type="primary"
                    icon={copied ? <CheckOutlined /> : <CopyOutlined />}
                    onClick={copyLink}
                  />
                </Tooltip>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground flex items-center gap-1">
                <LinkOutlined />
                <span>
                  {(link.bytes / 1024).toFixed(1)} KB payload{' '}
                  {link.strippedImages ? '· images omitted for compact URL' : ''}
                </span>
              </p>
            </div>

            <div className="flex gap-2">
              <Button type="primary" icon={<ShareAltOutlined />} onClick={nativeShare} className="flex-1">
                Share…
              </Button>
              <Button icon={<MessageOutlined className="text-emerald-500" />} onClick={whatsapp} className="flex-1">
                WhatsApp
              </Button>
            </div>

            <p className="text-[11px] text-muted-foreground bg-muted/30 p-2.5 rounded-lg border border-border leading-relaxed">
              💡 <strong>Tip:</strong> Send the passphrase through a different channel (such as SMS or in person) than the link itself for maximum security.
            </p>
          </div>
        )}
      </div>
    </Modal>
  )
}
