import { useEffect, useRef, useState, useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Dropdown,
  Button,
  Input,
  Tag,
  Badge,
  Alert,
  Empty,
  Popconfirm,
  Tooltip,
  Space,
  Typography,
  Segmented,
  Card,
  Divider,
} from 'antd'
import {
  PlusOutlined,
  FilePdfOutlined,
  CopyOutlined,
  DeleteOutlined,
  MoreOutlined,
  CloudDownloadOutlined,
  CloudUploadOutlined,
  SearchOutlined,
  BookOutlined,
  AppstoreOutlined,
  ThunderboltOutlined,
  FileTextOutlined,
  FolderOutlined,
  DatabaseOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons'
import { KanbanSquare } from 'lucide-react'
import { useAppStore } from '@/core/store/useAppStore'
import { useResumeStore } from '@/core/store/useResumeStore'
import { saveDoc, deleteDoc, requestDurability, getDurabilityStatus, type DurabilityStatus } from '@/features/storage/storage'
import { exportFullBackup, importFullBackup } from '@/features/storage/backup'
import { uid, timeAgo, cn } from '@/shared/utils'
import type { ResumeDocument } from '@/core/types/document'
import { PreviewThumb } from '@/components/preview/PreviewThumb'
import { Logo } from '@/shared/ui/Logo'
import { ThemeToggle } from '@/shared/ui/ThemeToggle'
import { useResumeActions, NewResumeModal, SamplePicker } from '@/components/dashboard/newResume'
import { InstallButton } from '@/shared/ui/InstallButton'
import { useTitle } from '@/lib/useTitle'

const { Text, Title, Paragraph } = Typography

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000
const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000
const DURABILITY_DISMISS_KEY = 'elevatecv:durability-notice-dismissed'
const BACKUP_DISMISS_KEY = 'elevatecv:backup-notice-dismissed'

function readTimestamp(key: string): number {
  try {
    return Number(localStorage.getItem(key) || 0)
  } catch {
    return 0
  }
}
function writeTimestamp(key: string) {
  try {
    localStorage.setItem(key, String(Date.now()))
  } catch {
    /* private mode */
  }
}

export type StorageNoticeKind = 'durability' | 'backup'

export interface StorageNoticeInput {
  durability: DurabilityStatus
  library: { createdAt: number }[]
  lastBackup: number
  dismissedAt: { durability: number; backup: number }
  now: number
}

export function computeStorageNotice({
  durability,
  library,
  lastBackup,
  dismissedAt,
  now,
}: StorageNoticeInput): StorageNoticeKind | null {
  if (durability === 'denied' && now - dismissedAt.durability > FOURTEEN_DAYS_MS) return 'durability'
  if (!library.length) return null
  const oldest = Math.min(...library.map((r) => r.createdAt || now))
  const settledIn = now - oldest > TWO_DAYS_MS
  const backupStale = !lastBackup || now - lastBackup > FOURTEEN_DAYS_MS
  if (settledIn && backupStale && now - dismissedAt.backup > FOURTEEN_DAYS_MS) return 'backup'
  return null
}

export function DashboardPage() {
  useEffect(() => {
    try {
      const ua = navigator.userAgent
      const isSafari = /safari/i.test(ua) && !/chrome|crios|chromium|android|edg|fxios/i.test(ua)
      const installed =
        window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true
      if (isSafari && !installed && !localStorage.getItem('elevatecv:safari-nudge')) {
        localStorage.setItem('elevatecv:safari-nudge', '1')
        useAppStore
          .getState()
          .toast(
            'Heads-up: Safari clears local site data after 7 days without a visit. Install ElevateCV as an app or export a backup to keep your resumes safe.',
            'info'
          )
      }
    } catch {
      /* never block the dashboard over a nudge */
    }
  }, [])

  useTitle('Your Resumes · ElevateCV')
  const navigate = useNavigate()
  const library = useAppStore((s) => s.library)

  const [durability, setDurability] = useState<DurabilityStatus>(getDurabilityStatus())
  useEffect(() => {
    let alive = true
    requestDurability().then((status) => {
      if (alive) setDurability(status)
    })
    return () => {
      alive = false
    }
  }, [])

  const [dismissedAt, setDismissedAt] = useState(() => ({
    durability: readTimestamp(DURABILITY_DISMISS_KEY),
    backup: readTimestamp(BACKUP_DISMISS_KEY),
  }))
  const now = Date.now()
  const lastBackup = readTimestamp('elevatecv:last-backup')
  const notice = computeStorageNotice({ durability, library, lastBackup, dismissedAt, now })
  const dismissNotice = () => {
    if (!notice) return
    const key = notice === 'durability' ? DURABILITY_DISMISS_KEY : BACKUP_DISMISS_KEY
    writeTimestamp(key)
    setDismissedAt((s) => ({ ...s, [notice]: Date.now() }))
  }

  const refreshLibrary = useAppStore((s) => s.refreshLibrary)
  const toast = useAppStore((s) => s.toast)
  const { create, importFile, importJsonText, importPdf, parsingModal } = useResumeActions()
  const fileRef = useRef<HTMLInputElement>(null)
  const pdfRef = useRef<HTMLInputElement>(null)
  const backupRef = useRef<HTMLInputElement>(null)
  const [parseMode, setParseMode] = useState<'ai' | 'local'>('ai')
  const [chooser, setChooser] = useState(false)
  const [sampleOpen, setSampleOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'alpha'>('updated')

  useEffect(() => {
    refreshLibrary()
  }, [refreshLibrary])

  const onBackup = async () => {
    try {
      const n = await exportFullBackup()
      toast(`Backed up ${n} resume${n === 1 ? '' : 's'} + settings`, 'success')
    } catch {
      toast('Could not create the backup', 'error')
    }
  }

  const onRestore = async (file?: File) => {
    if (!file) return
    try {
      const r = await importFullBackup(file, 'merge')
      await refreshLibrary()
      toast(
        `Restored ${r.resumes} resume${r.resumes === 1 ? '' : 's'}${r.tracker ? ` + ${r.tracker} application${r.tracker === 1 ? '' : 's'}` : ''}`,
        'success'
      )
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not restore that backup', 'error')
    }
  }

  const filteredLibrary = useMemo(() => {
    let list = library.filter((doc) => {
      if (!searchQuery.trim()) return true
      const q = searchQuery.toLowerCase()
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.content.basics.name?.toLowerCase().includes(q) ||
        doc.content.basics.label?.toLowerCase().includes(q)
      )
    })

    if (sortBy === 'updated') {
      list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    } else if (sortBy === 'created') {
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    } else if (sortBy === 'alpha') {
      list.sort((a, b) => a.title.localeCompare(b.title))
    }
    return list
  }, [library, searchQuery, sortBy])

  const backupMenuItems = [
    {
      key: 'backup',
      icon: <CloudDownloadOutlined />,
      label: 'Export Full Backup (JSON)',
      onClick: onBackup,
    },
    {
      key: 'restore',
      icon: <CloudUploadOutlined />,
      label: 'Restore Backup from File',
      onClick: () => backupRef.current?.click(),
    },
  ]

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      {/* Sidebar navigation */}
      <aside className="hidden md:flex w-64 flex-col border-r border-border bg-surface shrink-0">
        <div className="flex h-16 shrink-0 items-center px-6 border-b border-border">
          <Logo to="/" />
        </div>
        <nav className="flex-1 overflow-y-auto px-4 py-6 flex flex-col gap-2">
          <div className="text-xs font-semibold text-muted-foreground mb-2 px-3 uppercase tracking-wider">
            Workspace
          </div>
          <Link
            to="/app"
            className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium shadow-xs transition-colors"
            style={{ backgroundColor: '#2563eb', color: '#ffffff' }}
          >
            <FileTextOutlined className="text-base" />
            <span className="flex-1">Resumes</span>
            <Badge count={library.length} overflowCount={99} style={{ backgroundColor: '#ffffff', color: '#2563eb' }} />
          </Link>
          <Link
            to="/tracker"
            className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium !text-muted-foreground transition-colors hover:bg-muted/70 hover:!text-foreground"
          >
            <KanbanSquare className="h-4 w-4" />
            <span>Job Tracker</span>
          </Link>

          <div className="mt-8 text-xs font-semibold text-muted-foreground mb-2 px-3 uppercase tracking-wider">
            Data Management
          </div>
          <Dropdown menu={{ items: backupMenuItems }} trigger={['click']}>
            <button
              type="button"
              className="flex items-center justify-between w-full px-3.5 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-all cursor-pointer text-left"
            >
              <span className="flex items-center gap-3">
                <DatabaseOutlined className="text-base text-muted-foreground" />
                <span>Backup & Data</span>
              </span>
              <span className="text-xs opacity-60">▾</span>
            </button>
          </Dropdown>
        </nav>
        <div className="border-t border-border p-4 flex items-center justify-between">
          <ThemeToggle />
          <InstallButton />
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-surface px-6 md:px-8">
          <div className="md:hidden">
            <Logo to="/" compact />
          </div>
          <div className="hidden md:flex items-center gap-3">
            <h1 className="text-lg font-semibold tracking-tight">Dashboard</h1>
            <Tag color="blue" className="rounded-full px-2.5 py-0.5 text-xs font-medium">
              Local & Private
            </Tag>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setChooser(true)}
              className="font-medium shadow-xs"
            >
              New Resume
            </Button>
            <div className="md:hidden">
              <ThemeToggle />
            </div>
          </div>
        </header>

        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => importFile(e.target.files?.[0])}
        />
        <input
          ref={pdfRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.[0]) {
              importPdf(e.target.files[0], parseMode)
              e.target.value = ''
            }
          }}
        />
        <input
          ref={backupRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => onRestore(e.target.files?.[0])}
        />

        <main className="flex-1 overflow-y-auto px-6 py-8 md:px-8 md:py-10 bg-background">
          <div className="mx-auto max-w-6xl space-y-6">
            {notice && (
              <Alert
                message={
                  notice === 'durability'
                    ? 'Storage Durability Notice'
                    : 'Periodic Backup Recommended'
                }
                description={
                  notice === 'durability'
                    ? 'Your browser has not guaranteed permanent storage for this site — it may clear resumes under disk pressure. Export a backup to stay protected.'
                    : 'It has been a while since your last backup. Download a JSON backup so your offline resumes are always safe.'
                }
                type="warning"
                showIcon
                closable
                onClose={dismissNotice}
                action={
                  <Button size="small" type="primary" ghost onClick={onBackup} icon={<CloudDownloadOutlined />}>
                    Back up now
                  </Button>
                }
                className="rounded-xl border-amber-500/20 shadow-xs"
              />
            )}

            {/* Header / Action Banner Container */}
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <h2 className="text-2xl font-bold tracking-tight text-foreground">
                      Your Resumes
                    </h2>
                    <Badge
                      count={library.length}
                      showZero
                      overflowCount={999}
                      style={{ backgroundColor: 'var(--primary, #1677ff)' }}
                    />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Stored securely in your browser's private offline database. 100% private, zero server telemetry.
                  </p>
                </div>

                <Space wrap size="middle">
                  <Button
                    icon={<FilePdfOutlined />}
                    onClick={() => pdfRef.current?.click()}
                    className="font-medium"
                  >
                    Import PDF
                  </Button>
                  <Button
                    icon={<BookOutlined />}
                    onClick={() => setSampleOpen(true)}
                    className="font-medium"
                  >
                    Sample Templates
                  </Button>
                </Space>
              </div>

              {/* Filter and Search Bar */}
              {library.length > 0 && (
                <>
                  <Divider className="my-5 border-border/60" />
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <Input
                      placeholder="Search resumes by title, candidate name, or role..."
                      prefix={<SearchOutlined className="text-muted-foreground" />}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      allowClear
                      className="sm:max-w-md"
                    />

                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <span className="text-xs font-semibold text-muted-foreground">Sort By:</span>
                      <Segmented
                        options={[
                          { label: 'Recently Edited', value: 'updated' },
                          { label: 'Created Date', value: 'created' },
                          { label: 'Alphabetical (A-Z)', value: 'alpha' },
                        ]}
                        value={sortBy}
                        onChange={(val) => setSortBy(val as any)}
                        size="middle"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Resume Content Grid Container */}
            {library.length === 0 ? (
              <EmptyState
                onNew={() => setChooser(true)}
                onExample={() => setSampleOpen(true)}
                onImport={() => fileRef.current?.click()}
              />
            ) : filteredLibrary.length === 0 ? (
              <div className="rounded-2xl border border-border bg-surface p-16 text-center shadow-xs">
                <Empty description={<span className="text-muted-foreground">No resumes match "{searchQuery}"</span>}>
                  <Button type="primary" onClick={() => setSearchQuery('')}>Clear Filter</Button>
                </Empty>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
                <NewCard onClick={() => setChooser(true)} />
                {filteredLibrary.map((doc) => (
                  <ResumeCard
                    key={doc.id}
                    doc={doc}
                    onOpen={() => {
                      useResumeStore.getState().load(doc)
                      navigate(`/resume/${doc.id}`)
                    }}
                    onChanged={refreshLibrary}
                  />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {chooser && (
        <NewResumeModal
          onBlank={() => {
            setChooser(false)
            create(false)
          }}
          onExample={() => {
            setChooser(false)
            setSampleOpen(true)
          }}
          onImport={() => {
            setChooser(false)
            fileRef.current?.click()
          }}
          onImportPdf={(mode) => {
            setParseMode(mode || 'ai')
            setChooser(false)
            pdfRef.current?.click()
          }}
          onImportJsonText={importJsonText}
          onClose={() => setChooser(false)}
        />
      )}

      {sampleOpen && (
        <SamplePicker
          onClose={() => setSampleOpen(false)}
          onPick={(p) => {
            setSampleOpen(false)
            create(true, p.template, p.content, p.tweaks)
          }}
        />
      )}

      {parsingModal}
    </div>
  )
}

// Backwards compatibility alias
export const Dashboard = DashboardPage

function EmptyState({
  onNew,
  onExample,
  onImport,
}: {
  onNew: () => void
  onExample: () => void
  onImport: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-20 text-center bg-surface shadow-xs">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-4">
        <FileTextOutlined style={{ fontSize: 28 }} />
      </div>
      <h2 className="text-xl font-bold tracking-tight text-foreground">No Resumes in Your Library</h2>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground leading-relaxed">
        Start crafting your resume with real-time ATS keyword matching, precision formatting, and instant PDF downloads.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button type="primary" icon={<PlusOutlined />} onClick={onNew} size="middle">
          New Resume
        </Button>
        <Button icon={<BookOutlined />} onClick={onExample} size="middle">
          Start from Example
        </Button>
        <Button icon={<CloudUploadOutlined />} onClick={onImport} size="middle">
          Import JSON
        </Button>
      </div>
      <p className="mt-4 text-xs text-muted-foreground/80">
        Import a JSON Resume file or bring in an existing PDF resume with our on-device or AI parser.
      </p>
    </div>
  )
}

function NewCard({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group flex aspect-[210/297] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-surface p-4 text-muted-foreground transition-all duration-200 hover:border-primary hover:bg-primary/5 hover:text-primary hover:shadow-md cursor-pointer"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/60 transition-transform duration-200 group-hover:scale-110 group-hover:bg-primary group-hover:text-white">
        <PlusOutlined className="text-xl" />
      </div>
      <div className="text-center">
        <span className="text-sm font-semibold block text-foreground group-hover:text-primary transition-colors">
          Create New
        </span>
        <span className="text-xs text-muted-foreground group-hover:text-primary/80">
          Blank or Template
        </span>
      </div>
    </button>
  )
}

function ResumeCard({
  doc,
  onOpen,
  onChanged,
}: {
  doc: ResumeDocument
  onOpen: () => void
  onChanged: () => void
}) {
  const toast = useAppStore((s) => s.toast)
  const [isDeleting, setIsDeleting] = useState(false)

  const duplicate = async () => {
    const copy: ResumeDocument = {
      ...structuredClone(doc),
      id: uid('res'),
      title: `${doc.title} (copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    await saveDoc(copy)
    await onChanged()
    toast('Resume duplicated', 'success')
  }

  const handleDelete = async () => {
    setIsDeleting(true)
    try {
      await deleteDoc(doc.id)
      await onChanged()
      toast('Resume deleted')
    } catch {
      toast('Could not delete resume', 'error')
    } finally {
      setIsDeleting(false)
    }
  }

  const menuItems = [
    {
      key: 'open',
      icon: <ThunderboltOutlined />,
      label: 'Open in Editor',
      onClick: onOpen,
    },
    {
      key: 'duplicate',
      icon: <CopyOutlined />,
      label: 'Duplicate Resume',
      onClick: duplicate,
    },
    {
      type: 'divider' as const,
    },
    {
      key: 'delete',
      icon: <DeleteOutlined />,
      label: 'Delete Resume',
      danger: true,
      onClick: handleDelete,
    },
  ]

  return (
    <Card
      hoverable
      className="group overflow-hidden rounded-2xl border-border bg-surface shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-primary/50 hover:shadow-md flex flex-col justify-between"
      styles={{ body: { padding: '12px 14px' } }}
      cover={
        <div
          onClick={onOpen}
          className="flex aspect-[210/297] justify-center overflow-hidden bg-white relative cursor-pointer border-b border-border/60"
        >
          <PreviewThumb doc={doc} width={210} />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-200" />
        </div>
      }
    >
      <div className="flex flex-col justify-between h-full">
        <div>
          <div className="flex items-center justify-between gap-1">
            <Tooltip title={doc.title}>
              <h3
                onClick={onOpen}
                className="truncate text-sm font-semibold text-foreground group-hover:text-primary transition-colors cursor-pointer flex-1"
              >
                {doc.title}
              </h3>
            </Tooltip>

            <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottomRight">
              <Button
                type="text"
                size="small"
                icon={<MoreOutlined />}
                className="text-muted-foreground hover:text-foreground shrink-0"
                aria-label="Resume options"
              />
            </Dropdown>
          </div>

          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {doc.content.basics.name || 'Untitled'} · {doc.content.basics.label || 'No role specified'}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between pt-2 border-t border-border/40 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <ClockCircleOutlined className="text-[10px]" />
            <span>{timeAgo(doc.updatedAt)}</span>
          </span>
          <Tag color="blue" className="m-0 text-[10px] px-1.5 py-0 rounded font-normal">
            {doc.metadata.template || 'classic'}
          </Tag>
        </div>
      </div>
    </Card>
  )
}


