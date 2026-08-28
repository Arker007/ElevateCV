import { prettyUrl } from './atoms'
import type { LinkDisplay, LongUrlBehavior } from '@/core/types/metadata'

export function extractDomain(url?: string): string {
  if (!url) return ''
  try {
    const normalized = url.startsWith('http://') || url.startsWith('https://') ? url : `https://${url}`
    const parsed = new URL(normalized)
    return parsed.hostname.replace(/^www\./i, '')
  } catch {
    return url.replace(/^https?:\/\//i, '').split('/')[0].replace(/^www\./i, '')
  }
}

export interface FormatLinkDisplayOptions {
  url?: string
  label?: string
  display?: LinkDisplay
  longUrlBehavior?: LongUrlBehavior
  network?: string
  username?: string
}

export function formatLinkDisplay({
  url,
  label,
  display = 'auto',
  longUrlBehavior = 'auto',
  network,
  username,
}: FormatLinkDisplayOptions): string {
  if (longUrlBehavior === 'domain-only') {
    if (url) return extractDomain(url)
    if (label) return label
    return ''
  }

  switch (display) {
    case 'full':
      if (url) return url
      return label || ''
    case 'domain-username':
      if (url) {
        const domain = extractDomain(url)
        const cleanUser = username ? username.replace(/^@+/, '') : ''
        if (cleanUser) return `${domain}/${cleanUser}`
        return domain
      }
      if (network && username) {
        const cleanUser = username.replace(/^@+/, '')
        return `${network.toLowerCase()}.com/${cleanUser}`
      }
      if (username) return username.replace(/^@+/, '')
      return label || ''
    case 'custom':
      if (label) return label
      if (url) return prettyUrl(url)
      return ''
    case 'auto':
    default:
      if (url) return prettyUrl(url)
      if (label) return label
      return ''
  }
}
