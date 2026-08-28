import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  DndContext,
  closestCorners,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDroppable,
  DragOverlay,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Button,
  Modal,
  Input,
  Select,
  Tag,
  Badge,
  Tooltip,
  Popconfirm,
  Space,
} from 'antd'
import {
  PlusOutlined,
  DeleteOutlined,
  LinkOutlined,
  HolderOutlined,
  EnvironmentOutlined,
  DollarCircleOutlined,
  FileTextOutlined,
  ArrowLeftOutlined,
} from '@ant-design/icons'
import { KanbanSquare, Plus, ExternalLink, GripVertical, MapPin, DollarSign } from 'lucide-react'
import type { JobApplication, JobStatus } from '@/core/types/tracker'
import { JOB_STATUSES } from '@/core/types/tracker'
import { loadTracker, saveTracker } from '@/features/storage/storage'
import { uid, debounce, cn, safeHref } from '@/shared/utils'
import { Logo } from '@/shared/ui/Logo'
import { ThemeToggle } from '@/shared/ui/ThemeToggle'
import { useTitle } from '@/lib/useTitle'

export function TrackerPage() {
  useTitle('Job Application Tracker · ElevateCV')
  const [apps, setApps] = useState<JobApplication[]>([])
  const [loaded, setLoaded] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [editing, setEditing] = useState<JobApplication | null>(null)
  const saveRef = useRef(debounce((a: JobApplication[]) => saveTracker(a), 500))
  const appsRef = useRef(apps)
  appsRef.current = apps

  useEffect(() => {
    document.getElementById('boot-splash')?.remove()
    loadTracker().then((a) => {
      setApps(a)
      setLoaded(true)
    })
    return () => saveRef.current.flush(appsRef.current)
  }, [])

  const commit = (next: JobApplication[]) => {
    setApps(next)
    saveRef.current(next)
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null)
    const { active, over } = e
    if (!over) return
    const activeIdStr = String(active.id)
    const overIdStr = String(over.id)
    if (activeIdStr === overIdStr) return
    commit(moveCard(apps, activeIdStr, overIdStr))
  }

  const addCard = (status: JobStatus) => {
    const now = Date.now()
    const card: JobApplication = { id: uid('job'), company: '', role: '', status, createdAt: now, updatedAt: now }
    commit([...apps, card])
    setEditing(card)
  }
  const saveCard = (card: JobApplication) => {
    commit(apps.map((a) => (a.id === card.id ? { ...card, updatedAt: Date.now() } : a)))
    setEditing(null)
  }
  const deleteCard = (id: string) => {
    commit(apps.filter((a) => a.id !== id))
    setEditing(null)
  }

  const activeCard = activeId ? apps.find((a) => a.id === activeId) : null

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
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
            className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium !text-muted-foreground transition-colors hover:bg-muted/70 hover:!text-foreground"
          >
            <ArrowLeftOutlined className="h-4 w-4" />
            <span>Back to Resumes</span>
          </Link>
          <Link
            to="/tracker"
            className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium shadow-xs transition-colors"
            style={{ backgroundColor: '#2563eb', color: '#ffffff' }}
          >
            <KanbanSquare className="h-4 w-4" />
            <span className="flex-1">Job Tracker</span>
            <Badge count={apps.length} overflowCount={99} style={{ backgroundColor: '#ffffff', color: '#2563eb' }} />
          </Link>
        </nav>
        <div className="border-t border-border p-4 flex items-center justify-between">
          <ThemeToggle />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-surface px-6 md:px-8">
          <div className="md:hidden">
            <Logo to="/" compact />
          </div>
          <div className="hidden md:flex items-center gap-3">
            <h1 className="text-lg font-semibold tracking-tight">Job Applications Tracker</h1>
            <Tag color="blue" className="rounded-full px-2.5 py-0.5 text-xs font-medium">
              {apps.length} {apps.length === 1 ? 'Opportunity' : 'Opportunities'}
            </Tag>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => addCard('wishlist')}
              className="font-medium shadow-xs"
            >
              Add Application
            </Button>
            <div className="md:hidden">
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-x-auto p-6 md:p-8 bg-background">
          {!loaded ? null : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={(e: DragStartEvent) => setActiveId(String(e.active.id))}
              onDragEnd={onDragEnd}
            >
              <div className="flex h-full min-w-max gap-4 items-start pb-6">
                {JOB_STATUSES.map((col) => (
                  <Column
                    key={col.id}
                    status={col.id}
                    label={col.label}
                    color={col.color}
                    cards={apps.filter((a) => a.status === col.id)}
                    onAdd={() => addCard(col.id)}
                    onEdit={setEditing}
                  />
                ))}
              </div>
              <DragOverlay>{activeCard ? <Card card={activeCard} overlay /> : null}</DragOverlay>
            </DndContext>
          )}
        </main>
      </div>

      {editing && <EditModal card={editing} onSave={saveCard} onDelete={deleteCard} onClose={() => setEditing(null)} />}
    </div>
  )
}

// Backwards compatibility alias
export const Tracker = TrackerPage

function Column({
  status,
  label,
  color,
  cards,
  onAdd,
  onEdit,
}: {
  status: JobStatus
  label: string
  color: string
  cards: JobApplication[]
  onAdd: () => void
  onEdit: (c: JobApplication) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}` })
  return (
    <div className="flex w-76 shrink-0 flex-col rounded-2xl border border-border bg-surface p-3 shadow-xs">
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white/20" style={{ background: color }} />
          <span className="text-sm font-semibold text-foreground">{label}</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
            {cards.length}
          </span>
        </div>
        <Button
          type="text"
          size="small"
          icon={<PlusOutlined />}
          onClick={onAdd}
          aria-label={`Add to ${label}`}
          className="text-muted-foreground hover:text-foreground"
        />
      </div>

      <div
        ref={setNodeRef}
        className={cn(
          'flex min-h-[140px] flex-1 flex-col gap-2.5 rounded-xl border border-dashed p-2 transition-colors duration-200',
          isOver ? 'border-primary bg-primary/5' : 'border-border/60 bg-muted/20'
        )}
      >
        <SortableContext items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          {cards.map((c) => (
            <SortableCard key={c.id} card={c} onEdit={() => onEdit(c)} />
          ))}
        </SortableContext>
        {cards.length === 0 && (
          <div className="flex flex-1 items-center justify-center py-6 text-center text-xs text-muted-foreground/60">
            Drag cards here or click +
          </div>
        )}
      </div>
    </div>
  )
}

function SortableCard({ card, onEdit }: { card: JobApplication; onEdit: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: card.id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 }}
    >
      <Card
        card={card}
        onEdit={onEdit}
        handle={{ attributes: attributes as unknown as Record<string, unknown>, listeners: listeners as Record<string, unknown> | undefined }}
      />
    </div>
  )
}

function Card({
  card,
  onEdit,
  handle,
  overlay,
}: {
  card: JobApplication
  onEdit?: () => void
  handle?: { attributes: Record<string, unknown>; listeners: Record<string, unknown> | undefined }
  overlay?: boolean
}) {
  return (
    <div
      className={cn(
        'group rounded-xl border border-border bg-surface p-3 shadow-xs transition-all hover:border-primary/50 hover:shadow-sm',
        overlay && 'shadow-lg border-primary rotate-1'
      )}
    >
      <div className="flex items-start gap-2">
        {handle && (
          <button
            className="mt-0.5 cursor-grab text-muted-foreground/40 hover:text-muted-foreground active:cursor-grabbing shrink-0"
            {...(handle.attributes as object)}
            {...(handle.listeners as object)}
            aria-label="Drag"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}
        <button className="min-w-0 flex-1 text-left cursor-pointer" onClick={onEdit}>
          <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
            {card.company || 'Untitled Company'}
          </p>
          <p className="truncate text-xs text-muted-foreground mt-0.5">{card.role || 'Position / Role'}</p>
          <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
            {card.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 text-muted-foreground/70" />
                {card.location}
              </span>
            )}
            {card.salary && (
              <span className="inline-flex items-center gap-1">
                <DollarSign className="h-3 w-3 text-emerald-500" />
                {card.salary}
              </span>
            )}
          </div>
        </button>
        {safeHref(card.url) && (
          <a
            href={safeHref(card.url)}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1 rounded-md text-muted-foreground/60 hover:text-primary hover:bg-primary/5 transition-colors shrink-0"
            onClick={(e) => e.stopPropagation()}
            title="Open job posting"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </div>
  )
}

function EditModal({
  card,
  onSave,
  onDelete,
  onClose,
}: {
  card: JobApplication
  onSave: (c: JobApplication) => void
  onDelete: (id: string) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(card)
  const set = (k: keyof JobApplication, v: any) => setDraft((d) => ({ ...d, [k]: v }))

  return (
    <Modal
      open={true}
      onCancel={onClose}
      footer={null}
      title="Application Details"
      width={520}
      centered
    >
      <div className="space-y-4 pt-2">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Company *</label>
            <Input
              placeholder="e.g. Acme Corp"
              value={draft.company}
              onChange={(e) => set('company', e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Role / Title *</label>
            <Input
              placeholder="e.g. Senior Frontend Engineer"
              value={draft.role}
              onChange={(e) => set('role', e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Location</label>
            <Input
              placeholder="e.g. Remote / New York, NY"
              value={draft.location ?? ''}
              onChange={(e) => set('location', e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Salary / Range</label>
            <Input
              placeholder="e.g. $140k - $160k"
              value={draft.salary ?? ''}
              onChange={(e) => set('salary', e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Job Posting URL</label>
          <Input
            placeholder="https://..."
            value={draft.url ?? ''}
            onChange={(e) => set('url', e.target.value)}
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Status Column</label>
          <Select
            className="w-full"
            value={draft.status}
            onChange={(val) => set('status', val)}
            options={JOB_STATUSES.map((s) => ({
              label: (
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                  <span>{s.label}</span>
                </div>
              ),
              value: s.id,
            }))}
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Notes & Interview Steps</label>
          <Input.TextArea
            rows={3}
            placeholder="Recruiter contact, interview dates, key highlights..."
            value={draft.notes ?? ''}
            onChange={(e) => set('notes', e.target.value)}
          />
        </div>

        <div className="mt-5 flex items-center justify-between pt-3 border-t border-border">
          <Popconfirm
            title="Delete application"
            description="Are you sure you want to remove this job opportunity?"
            onConfirm={() => onDelete(card.id)}
            okText="Yes, delete"
            cancelText="Cancel"
            okButtonProps={{ danger: true }}
          >
            <Button danger icon={<DeleteOutlined />}>
              Delete
            </Button>
          </Popconfirm>

          <Space>
            <Button onClick={onClose}>Cancel</Button>
            <Button type="primary" onClick={() => onSave(draft)}>
              Save Changes
            </Button>
          </Space>
        </div>
      </div>
    </Modal>
  )
}

function moveCard(apps: JobApplication[], activeId: string, overId: string): JobApplication[] {
  const active = apps.find((a) => a.id === activeId)
  if (!active) return apps
  const rest = apps.filter((a) => a.id !== activeId)

  if (overId.startsWith('col:')) {
    const status = overId.slice(4) as JobStatus
    let lastIdx = -1
    rest.forEach((a, i) => {
      if (a.status === status) lastIdx = i
    })
    const updated = { ...active, status, updatedAt: Date.now() }
    rest.splice(lastIdx + 1, 0, updated)
    return rest
  }

  const activeIndexOrig = apps.findIndex((a) => a.id === activeId)
  const overIndexOrig = apps.findIndex((a) => a.id === overId)
  if (overIndexOrig < 0) return apps
  const overIndexInRest = rest.findIndex((a) => a.id === overId)
  const insertAt = activeIndexOrig < overIndexOrig ? overIndexInRest + 1 : overIndexInRest
  const status = apps[overIndexOrig].status
  const updated = { ...active, status, updatedAt: Date.now() }
  rest.splice(insertAt, 0, updated)
  return rest
}

