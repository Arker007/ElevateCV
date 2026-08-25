import { Link } from 'react-router-dom'

export function Logo({
  to = '/app',
  compact = false,
  className,
  textColor,
}: {
  to?: string
  compact?: boolean
  className?: string
  textColor?: string
}) {
  return (
    <Link to={to} className={`flex items-center gap-2 ${className || ''}`} aria-label="ElevateCV home">
      <span
        className="relative inline-flex h-7 w-7 items-center justify-center overflow-hidden rounded-[6px] shadow-soft shrink-0"
        style={{ background: 'linear-gradient(140deg,#1677ff 0%,#4096ff 45%,#69b1ff 100%)' }}
      >
        {/* subtle top highlight for a metallic feel */}
        <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2" style={{ background: 'linear-gradient(180deg,rgba(255,255,255,.35),transparent)' }} />
        {/* "E" monogram for ElevateCV */}
        <svg viewBox="0 0 24 24" className="relative h-[18px] w-[18px]" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 7H7v10h10" />
          <path d="M7 12h8" />
        </svg>
      </span>
      {!compact && (
        <span className={`text-base font-semibold tracking-tight transition-colors ${textColor || 'text-foreground'}`}>
          Elevate<span style={{ color: '#1677ff' }}>CV</span>
        </span>
      )}
    </Link>
  )
}
