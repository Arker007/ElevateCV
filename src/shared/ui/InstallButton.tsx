import { Button } from 'antd'
import { Download } from 'lucide-react'
import { useInstallPrompt } from '@/hooks/useInstallPrompt'

/**
 * "Install app" button — only renders when the browser reports the PWA is
 * installable (Chrome/Edge/Android) and it isn't already installed. Makes the
 * install one obvious tap instead of hunting in the browser menu.
 */
export function InstallButton({ className, ghost }: { className?: string; ghost?: boolean }) {
  const { canInstall, promptInstall } = useInstallPrompt()
  if (!canInstall) return null
  return (
    <Button
      icon={<Download className="h-4 w-4" />}
      onClick={promptInstall}
      title="Install ElevateCV as an app"
      ghost={ghost}
      className={className}
      size="middle"
    >
      <span className="hidden sm:inline">Install app</span>
    </Button>
  )
}
