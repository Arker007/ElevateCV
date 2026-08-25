import { Button, Tooltip } from 'antd'
import { Moon, Sun } from 'lucide-react'
import { useAppStore } from '@/core/store/useAppStore'

/**
 * A plain, unambiguous light/dark switch. We resolve the current effective mode
 * (honouring the OS when the saved setting is still "system") and show the icon
 * of the mode you'll switch TO — Moon while light, Sun while dark.
 */
export function ThemeToggle() {
  const theme = useAppStore((s) => s.settings.theme)
  const update = useAppStore((s) => s.updateSettings)
  const isDark =
    theme === 'dark' ||
    (theme === 'system' && typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)

  const title = isDark ? 'Switch to light mode' : 'Switch to dark mode'

  return (
    <Tooltip title={title}>
      <Button
        type="text"
        icon={isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        onClick={() => update({ theme: isDark ? 'light' : 'dark' })}
        aria-label={title}
      />
    </Tooltip>
  )
}
