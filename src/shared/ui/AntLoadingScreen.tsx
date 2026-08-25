import React from 'react'
import { AntSpin } from './AntSpin'

export interface AntLoadingScreenProps {
  tip?: React.ReactNode
  description?: React.ReactNode
  fullScreen?: boolean
  className?: string
  logo?: boolean
}

/**
 * Ant Design Full-Page / Section Loading Screen
 * Styled with Ant Design v5 design system tokens, typography, and primary blue colors.
 */
export function AntLoadingScreen({
  tip = 'Loading ElevateCV…',
  description = 'Initializing workspace & loading fonts',
  fullScreen = true,
  className = '',
  logo = true,
}: AntLoadingScreenProps) {
  const containerClasses = fullScreen
    ? 'fixed inset-0 z-50 flex flex-col items-center justify-center bg-white dark:bg-[#141414] text-[#000000e0] dark:text-[#ffffffd9] transition-all duration-300 font-sans'
    : `flex min-h-[320px] w-full flex-col items-center justify-center bg-transparent text-[#000000e0] dark:text-[#ffffffd9] p-8 font-sans ${className}`

  return (
    <div className={containerClasses} role="status" aria-live="polite">
      <div className="flex flex-col items-center justify-center gap-6 max-w-sm px-6 text-center animate-in fade-in zoom-in-95 duration-300">
        {/* Ant Design Logo Mark / Tag */}
        {logo && (
          <div className="flex items-center gap-2 px-3 py-1 rounded-full border border-[#d9d9d9] dark:border-[#303030] bg-[#fafafa] dark:bg-[#1f1f1f] shadow-sm">
            <span className="h-2 w-2 rounded-full bg-[#1677ff] animate-pulse" />
            <span className="text-[12px] font-medium tracking-wide text-[#000000a6] dark:text-[#ffffffa6]">
              ElevateCV Studio
            </span>
          </div>
        )}

        {/* Ant Design Spinner */}
        <AntSpin size="large" />

        {/* Typography */}
        <div className="space-y-1">
          <div className="text-[15px] font-semibold text-[#000000e0] dark:text-[#ffffffd9] tracking-tight">
            {tip}
          </div>
          {description && (
            <div className="text-[13px] text-[#00000073] dark:text-[#ffffff73] leading-relaxed">
              {description}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
