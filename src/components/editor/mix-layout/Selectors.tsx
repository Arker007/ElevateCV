import { LayoutModeType, HeaderPositionType } from './types'
import { cn } from '@/shared/utils'
import { Slider } from '@/shared/ui'

export function ModeSelector({ mode, setMode }: { mode: LayoutModeType, setMode: (m: LayoutModeType) => void }) {
  return (
    <div>
      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-2.5">
        Columns
      </label>
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setMode('ONE_COLUMN')}
          className={cn(
            'flex flex-col items-center gap-2 rounded-xl border p-3 transition text-center cursor-pointer',
            mode === 'ONE_COLUMN'
              ? 'border-primary bg-primary/10 ring-1 ring-primary text-primary shadow-xs'
              : 'border-border bg-surface hover:border-primary/50 text-muted-foreground'
          )}
        >
          <div className="flex h-10 w-full flex-col justify-center gap-1 rounded-md border border-border/80 bg-white p-2">
            <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
            <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
            <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
          </div>
          <span className="text-xs font-medium">One</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('TWO_COLUMN')}
          className={cn(
            'flex flex-col items-center gap-2 rounded-xl border p-3 transition text-center cursor-pointer',
            mode === 'TWO_COLUMN'
              ? 'border-primary bg-primary/10 ring-1 ring-primary text-primary shadow-xs'
              : 'border-border bg-surface hover:border-primary/50 text-muted-foreground'
          )}
        >
          <div className="flex h-10 w-full gap-1.5 rounded-md border border-border/80 bg-white p-2">
            <div className="flex flex-1 flex-col justify-center gap-1">
              <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
              <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
            </div>
            <div className="flex flex-1 flex-col justify-center gap-1">
              <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
              <span className="h-1.5 w-full rounded-full bg-slate-400/80" />
            </div>
          </div>
          <span className="text-xs font-medium">Two</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('MIX')}
          className={cn(
            'flex flex-col items-center gap-2 rounded-xl border p-3 transition text-center cursor-pointer',
            mode === 'MIX'
              ? 'border-primary bg-primary/10 ring-1 ring-primary text-primary shadow-xs'
              : 'border-border bg-surface hover:border-primary/50 text-muted-foreground'
          )}
        >
          <div className="flex h-10 w-full flex-col justify-center gap-1 rounded-md border border-border/80 bg-white p-2">
            <span className="h-1.5 w-full rounded-full bg-indigo-600" />
            <div className="flex gap-1">
              <span className="h-1.5 w-1/2 rounded-full bg-indigo-500" />
              <span className="h-1.5 w-1/2 rounded-full bg-indigo-500" />
            </div>
            <span className="h-1.5 w-3/4 rounded-full bg-indigo-400" />
          </div>
          <span className="text-xs font-medium">Mix</span>
        </button>
      </div>
    </div>
  )
}

export function HeaderPositionSelector({ headerPos, setHeaderPos }: { headerPos: HeaderPositionType, setHeaderPos: (pos: HeaderPositionType) => void }) {
  return (
    <div>
      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-2.5">
        Header Position
      </label>
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setHeaderPos('TOP')}
          className={cn(
            'flex flex-col items-center gap-2 rounded-xl border p-2.5 transition text-center cursor-pointer',
            headerPos === 'TOP'
              ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500 text-indigo-600 dark:text-indigo-400'
              : 'border-border bg-surface hover:border-border/80 text-muted-foreground'
          )}
        >
          <div className="flex h-12 w-full flex-col gap-1 rounded-md border border-border bg-white p-1.5">
            <div className="h-4 w-full bg-slate-400 rounded-xs" />
            <div className="h-2 w-full bg-slate-200 rounded-xs" />
          </div>
          <span className="text-xs font-medium">Top</span>
        </button>

        <button
          type="button"
          onClick={() => setHeaderPos('LEFT')}
          className={cn(
            'flex flex-col items-center gap-2 rounded-xl border p-2.5 transition text-center cursor-pointer',
            headerPos === 'LEFT'
              ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500 text-indigo-600 dark:text-indigo-400'
              : 'border-border bg-surface hover:border-border/80 text-muted-foreground'
          )}
        >
          <div className="flex h-12 w-full gap-1 rounded-md border border-border bg-white p-1.5">
            <div className="h-full w-1/2 bg-slate-400 rounded-xs" />
            <div className="h-full w-1/2 bg-slate-200 rounded-xs" />
          </div>
          <span className="text-xs font-medium">Left</span>
        </button>

        <button
          type="button"
          onClick={() => setHeaderPos('RIGHT')}
          className={cn(
            'flex flex-col items-center gap-2 rounded-xl border p-2.5 transition text-center cursor-pointer',
            headerPos === 'RIGHT'
              ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500 text-indigo-600 dark:text-indigo-400'
              : 'border-border bg-surface hover:border-border/80 text-muted-foreground'
          )}
        >
          <div className="flex h-12 w-full gap-1 rounded-md border border-border bg-white p-1.5">
            <div className="h-full w-1/2 bg-slate-200 rounded-xs" />
            <div className="h-full w-1/2 bg-indigo-600 rounded-xs" />
          </div>
          <span className="text-xs font-medium">Right</span>
        </button>
      </div>
    </div>
  )
}

export function ColumnWidthSlider({ mode, leftWidth, rightWidth, onChange }: { mode: LayoutModeType, leftWidth: number, rightWidth: number, onChange: (val: number) => void }) {
  if (mode !== 'MIX' && mode !== 'TWO_COLUMN') return null
  return (
    <Slider
      label="Column Width"
      value={leftWidth}
      min={20}
      max={80}
      step={1}
      leftText={leftWidth}
      rightText={rightWidth}
      headerValueText={`${leftWidth}% / ${rightWidth}%`}
      onChange={onChange}
    />
  )
}
