import React, { useEffect, useState } from 'react'
import { ConfigProvider, App as AntApp, theme as antTheme } from 'antd'
import { useAppStore } from '@/core/store/useAppStore'

export function AntThemeProvider({ children }: { children: React.ReactNode }) {
  const settingsTheme = useAppStore((s) => s.settings.theme)
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const checkDark = () => {
      const dark =
        settingsTheme === 'dark' ||
        (settingsTheme === 'system' &&
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-color-scheme: dark)').matches)
      setIsDark(dark)
    }
    checkDark()
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => checkDark()
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [settingsTheme])

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
        token: {
          colorPrimary: '#2563eb', // modern blue
          colorPrimaryHover: '#3b82f6',
          colorPrimaryActive: '#1d4ed8',
          colorSuccess: '#10b981',
          colorWarning: '#f59e0b',
          colorError: '#ef4444',
          colorInfo: '#2563eb',
          borderRadius: 8,
          borderRadiusLG: 12,
          borderRadiusSM: 6,
          fontFamily:
            'Plus Jakarta Sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          fontSize: 14,
          colorBgBase: isDark ? '#121216' : '#fafafa',
          colorBgContainer: isDark ? '#1a1a22' : '#ffffff',
          colorBgElevated: isDark ? '#23232e' : '#ffffff',
          colorBgLayout: isDark ? '#0f0f13' : '#f4f4f7',
          colorBorder: isDark ? '#2e2e3b' : '#e5e7eb',
          colorBorderSecondary: isDark ? '#252532' : '#f0f2f5',
          boxShadow: isDark
            ? '0 1px 2px 0 rgba(0, 0, 0, 0.45)'
            : '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)',
          boxShadowSecondary: isDark
            ? '0 4px 6px -1px rgba(0, 0, 0, 0.6), 0 2px 4px -2px rgba(0, 0, 0, 0.6)'
            : '0 4px 6px -1px rgba(0, 0, 0, 0.07), 0 2px 4px -2px rgba(0, 0, 0, 0.05)',
        },
        components: {
          Button: {
            controlHeight: 36,
            controlHeightSM: 30,
            controlHeightLG: 42,
            borderRadius: 8,
            fontWeight: 500,
          },
          Card: {
            borderRadiusLG: 12,
            colorBorderSecondary: isDark ? '#2e2e3b' : '#f0f2f5',
          },
          Input: {
            controlHeight: 36,
            borderRadius: 8,
          },
          Select: {
            controlHeight: 36,
            borderRadius: 8,
          },
          Segmented: {
            borderRadius: 8,
            borderRadiusSM: 6,
            trackBg: isDark ? '#141419' : '#f1f2f6',
            itemSelectedBg: '#2563eb',
            itemSelectedColor: '#ffffff',
            itemHoverBg: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
            trackPadding: 2,
          },
          Modal: {
            borderRadiusLG: 16,
          },
          Tabs: {
            titleFontSize: 14,
          },
          Collapse: {
            borderRadiusLG: 10,
          },
          Tooltip: {
            borderRadius: 6,
          },
        },
      }}
    >
      <AntApp>{children}</AntApp>
    </ConfigProvider>
  )
}
