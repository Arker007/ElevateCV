import { describe, expect, it } from 'vitest'
import { extractDomain, formatLinkDisplay } from './linkUtils'
import { getLinksSettings, LinksSchema } from '@/core/types/metadata'

describe('Links Customization System', () => {
  describe('LinksSchema & Defaults', () => {
    it('populates default link settings when empty object parsed', () => {
      const parsed = LinksSchema.parse({})
      expect(parsed.textStyle).toBe('plain')
      expect(parsed.display).toBe('auto')
      expect(parsed.showIcons).toBe(true)
      expect(parsed.iconStyle).toBe('subtle')
      expect(parsed.iconSize).toBe('small')
      expect(parsed.iconSpacing).toBe('normal')
      expect(parsed.pdfHyperlinks).toBe(true)
      expect(parsed.longUrlBehavior).toBe('auto')
    })

    it('preserves backward compatibility with legacy linkStyle & icons', () => {
      const legacyMeta = {
        typography: { linkStyle: 'colored' },
        layout: { icons: false, headerIconStyle: 'tinted' },
      }
      const settings = getLinksSettings(legacyMeta as any)
      expect(settings.textStyle).toBe('accent')
      expect(settings.showIcons).toBe(false)
      expect(settings.iconStyle).toBe('subtle')
    })
  })

  describe('extractDomain', () => {
    it('extracts domain correctly from full URL', () => {
      expect(extractDomain('https://www.github.com/johndoe/repo')).toBe('github.com')
      expect(extractDomain('http://linkedin.com/in/jane')).toBe('linkedin.com')
      expect(extractDomain('example.org')).toBe('example.org')
      expect(extractDomain('')).toBe('')
    })
  })

  describe('formatLinkDisplay', () => {
    const testUrl = 'https://github.com/johndoe/project-alpha'

    it('formats Auto display mode', () => {
      const res = formatLinkDisplay({ url: testUrl, display: 'auto' })
      expect(res).toBe('github.com/johndoe/project-alpha')
    })

    it('formats Full URL display mode', () => {
      const res = formatLinkDisplay({ url: testUrl, display: 'full' })
      expect(res).toBe('https://github.com/johndoe/project-alpha')
    })

    it('formats Domain / Username display mode', () => {
      const res = formatLinkDisplay({
        url: testUrl,
        display: 'domain-username',
        network: 'GitHub',
        username: 'johndoe',
      })
      expect(res).toBe('github.com/johndoe')
    })

    it('formats Custom Label display mode', () => {
      const res = formatLinkDisplay({
        url: testUrl,
        label: 'Project Alpha Repo',
        display: 'custom',
      })
      expect(res).toBe('Project Alpha Repo')
    })

    it('respects longUrlBehavior domain-only', () => {
      const res = formatLinkDisplay({
        url: testUrl,
        display: 'full',
        longUrlBehavior: 'domain-only',
      })
      expect(res).toBe('github.com')
    })
  })
})
