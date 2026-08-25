import React from 'react'

export interface AntSpinProps {
  size?: 'small' | 'default' | 'large' | 'xl'
  tip?: React.ReactNode
  description?: React.ReactNode
  spinning?: boolean
  className?: string
  style?: React.CSSProperties
  children?: React.ReactNode
}

/**
 * Authentic Ant Design v5 Spin Component
 * Features the signature 4-petal rotating dots indicator with Ant Design theme colors.
 */
export function AntSpin({
  size = 'default',
  tip,
  description,
  spinning = true,
  className = '',
  style,
  children,
}: AntSpinProps) {
  if (!spinning && children) {
    return <>{children}</>
  }

  // Size dimensions for the spin container and dots
  const sizeMap = {
    small: { container: 'w-3.5 h-3.5', dot: 'w-1.5 h-1.5', text: 'text-[12px]' },
    default: { container: 'w-5 h-5', dot: 'w-2 h-2', text: 'text-[13px]' },
    large: { container: 'w-8 h-8', dot: 'w-3 h-3', text: 'text-[14px]' },
    xl: { container: 'w-11 h-11', dot: 'w-4 h-4', text: 'text-[15px]' },
  }

  const { container, dot, text } = sizeMap[size] || sizeMap.default

  const spinIndicator = (
    <div className="inline-flex flex-col items-center justify-center gap-2.5">
      {/* Ant Design 4-dot rotating icon */}
      <div
        className={`relative ${container} text-[#1677ff] dark:text-[#1668dc] inline-block ant-spin-animate`}
        style={{
          transform: 'rotate(45deg)',
          animation: 'antRotate 1.2s infinite linear',
        }}
      >
        {/* Dot 1: Top-Left */}
        <span
          className={`absolute left-0 top-0 block ${dot} rounded-full bg-[#1677ff] dark:bg-[#1677ff] origin-[50%_50%]`}
          style={{
            opacity: 0.3,
            animation: 'antSpinMove 1s infinite linear alternate',
            animationDelay: '0s',
          }}
        />
        {/* Dot 2: Top-Right */}
        <span
          className={`absolute right-0 top-0 block ${dot} rounded-full bg-[#1677ff] dark:bg-[#1677ff] origin-[50%_50%]`}
          style={{
            opacity: 0.3,
            animation: 'antSpinMove 1s infinite linear alternate',
            animationDelay: '0.4s',
          }}
        />
        {/* Dot 3: Bottom-Right */}
        <span
          className={`absolute right-0 bottom-0 block ${dot} rounded-full bg-[#1677ff] dark:bg-[#1677ff] origin-[50%_50%]`}
          style={{
            opacity: 0.3,
            animation: 'antSpinMove 1s infinite linear alternate',
            animationDelay: '0.8s',
          }}
        />
        {/* Dot 4: Bottom-Left */}
        <span
          className={`absolute left-0 bottom-0 block ${dot} rounded-full bg-[#1677ff] dark:bg-[#1677ff] origin-[50%_50%]`}
          style={{
            opacity: 0.3,
            animation: 'antSpinMove 1s infinite linear alternate',
            animationDelay: '1.2s',
          }}
        />
      </div>

      {/* Optional tip or label */}
      {(tip || description) && (
        <div className="flex flex-col items-center text-center">
          {tip && (
            <div className={`font-normal text-[#1677ff] dark:text-[#1677ff] ${text}`}>
              {tip}
            </div>
          )}
          {description && (
            <div className="mt-0.5 text-[12px] text-[#00000073] dark:text-[#ffffff73]">
              {description}
            </div>
          )}
        </div>
      )}
    </div>
  )

  if (!children) {
    return (
      <div
        className={`ant-spin inline-flex items-center justify-center ${className}`}
        style={style}
        role="status"
        aria-label="Loading"
      >
        {spinIndicator}
      </div>
    )
  }

  return (
    <div className={`relative ${className}`} style={style}>
      {/* Blurred background content */}
      <div className="pointer-events-none select-none opacity-40 blur-[1px] transition-all duration-300">
        {children}
      </div>
      {/* Centered Ant Spin overlay */}
      <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/60 dark:bg-black/40 backdrop-blur-[1px]">
        {spinIndicator}
      </div>
    </div>
  )
}
