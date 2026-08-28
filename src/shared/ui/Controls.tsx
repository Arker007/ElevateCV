import { RotateCcw } from 'lucide-react'
import { cn } from '@/shared/utils'
import { Slider as AntSlider } from 'antd'

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
  format,
  defaultValue,
  onReset,
  leftText,
  rightText,
  headerValueText,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (v: number) => void
  format?: (v: number) => string
  defaultValue?: number
  onReset?: () => void
  leftText?: string | number
  rightText?: string | number
  headerValueText?: string
}) {
  const canReset = defaultValue !== undefined && Math.abs(value - defaultValue) > 0.0001
  const formattedVal = format ? format(value) : `${value}${unit}`
  const percentage = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))

  const displayLeft = leftText !== undefined ? leftText : (percentage > 18 ? formattedVal : '')
  const displayRight = rightText !== undefined ? rightText : (percentage <= 18 ? formattedVal : '')
  const displayHeader = headerValueText !== undefined ? headerValueText : formattedVal

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <label className="text-xs font-semibold text-foreground">{label}</label>
          {(canReset || onReset) && (
            <button
              type="button"
              onClick={() => {
                if (onReset) onReset()
                else if (defaultValue !== undefined) onChange(defaultValue)
              }}
              title={defaultValue !== undefined ? `Reset to default (${format ? format(defaultValue) : `${defaultValue}${unit}`})` : 'Reset to default'}
              className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-0.5 rounded cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" />
            </button>
          )}
        </div>
        <span className="text-[11px] font-mono text-muted-foreground">{displayHeader}</span>
      </div>

      <div className="custom-split-slider relative h-10 w-full select-none rounded-[10px] border border-border">
        {/* Background Layer */}
        <div className="absolute inset-0 rounded-[9px] overflow-hidden pointer-events-none bg-muted/30">
          <div
            className="absolute top-0 bottom-0 left-0 flex items-center px-4 font-bold text-white bg-primary text-xs whitespace-nowrap overflow-hidden select-none pointer-events-none"
            style={{ 
              width: `${percentage}%`,
              display: percentage === 0 ? 'none' : 'flex'
            }}
          >
            {displayLeft}
          </div>
          <div
            className="absolute top-0 bottom-0 right-0 flex items-center justify-end px-4 font-bold text-foreground text-xs whitespace-nowrap overflow-hidden select-none pointer-events-none"
            style={{ 
              width: `${100 - percentage}%`,
              display: percentage === 100 ? 'none' : 'flex'
            }}
          >
            {displayRight}
          </div>
        </div>

        {/* Interactive Slider */}
        <AntSlider
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={onChange}
          tooltip={{ formatter: null }}
        />
      </div>
    </div>
  )
}

export function Toggle({
  label,
  checked,
  onChange,
  defaultValue,
  onReset,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  defaultValue?: boolean
  onReset?: () => void
}) {
  const canReset = defaultValue !== undefined && checked !== defaultValue
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        <span className="text-sm text-foreground">{label}</span>
        {(canReset || onReset) && (
          <button
            type="button"
            onClick={() => {
              if (onReset) onReset()
              else if (defaultValue !== undefined) onChange(defaultValue)
            }}
            title={defaultValue !== undefined ? `Reset to default (${defaultValue ? 'On' : 'Off'})` : 'Reset to default'}
            className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-0.5 rounded cursor-pointer"
          >
            <RotateCcw className="w-2.5 h-2.5" />
          </button>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors', checked ? 'bg-primary' : 'bg-input')}
      >
        <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all', checked ? 'left-[18px]' : 'left-0.5')} />
      </button>
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="segmented w-full">
      {options.map((o) => (
        <button key={o.value} className="flex-1" data-active={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function ColorField({
  label,
  value,
  onChange,
  defaultValue,
  onReset,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  defaultValue?: string
  onReset?: () => void
}) {
  const canReset = defaultValue !== undefined && value.toLowerCase() !== defaultValue.toLowerCase()
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        <label className="text-xs font-medium text-muted-foreground">{label}</label>
        {(canReset || onReset) && (
          <button
            type="button"
            onClick={() => {
              if (onReset) onReset()
              else if (defaultValue !== undefined) onChange(defaultValue)
            }}
            title={defaultValue !== undefined ? `Reset to default (${defaultValue})` : 'Reset to default'}
            className="text-[10px] text-muted-foreground/60 hover:text-primary transition-colors inline-flex items-center p-0.5 rounded cursor-pointer"
          >
            <RotateCcw className="w-2.5 h-2.5" />
          </button>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 w-20 rounded border border-input bg-surface px-2 text-xs tabular-nums"
        />
        <label className="relative h-7 w-7 overflow-hidden rounded border border-input" style={{ background: value }}>
          <input
            type="color"
            value={normalizeHex(value)}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label={label}
          />
        </label>
      </div>
    </div>
  )
}

function normalizeHex(v: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v : '#000000'
}

export function FieldGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</h3>
      {children}
    </section>
  )
}
