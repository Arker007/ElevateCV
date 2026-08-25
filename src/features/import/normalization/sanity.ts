import type { ResumeContent } from '@/core/types/document'

const BANNED_NAME_SUBSTRINGS = [
  /curriculum\s*vitae/i,
  /resume/i,
  /biodata/i,
  /page\s*\d+(\s*of\s*\d+)?/i,
  /phone\s*:/i,
  /email\s*:/i,
  /contact/i,
  /profile/i,
]

export function cleanCandidateName(rawName: string): string {
  if (!rawName) return ''

  let cleaned = rawName
  for (const pat of BANNED_NAME_SUBSTRINGS) {
    cleaned = cleaned.replace(pat, '')
  }

  cleaned = cleaned.replace(/[^A-Za-z .'-]/g, '').trim()
  if (cleaned.length < 2) return ''

  const tokens = cleaned.split(/\s+/).filter(Boolean)
  if (tokens.length > 5) return ''

  // If ALL CAPS or ALL lower, convert to Title Case
  if (cleaned === cleaned.toUpperCase() || cleaned === cleaned.toLowerCase()) {
    cleaned = tokens
      .map((t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase())
      .join(' ')
  }

  return cleaned
}

export function sanitizeUrl(rawUrl: string): string {
  if (!rawUrl) return ''
  let u = rawUrl.trim()
  if (!/^https?:\/\//i.test(u) && !u.startsWith('mailto:')) {
    u = `https://${u}`
  }
  return u
}

export function sanitizePhone(rawPhone: string): string {
  if (!rawPhone) return ''
  return rawPhone.replace(/[^\d+().\-\s]/g, '').trim()
}

export function validateDateRangeOrder(start?: string, end?: string): { start?: string; end?: string } {
  if (!start || !end) return { start, end }

  // Compare simple ISO strings
  if (start.length >= 4 && end.length >= 4) {
    if (start > end) {
      // Swapped date range anomaly correction
      return { start: end, end: start }
    }
  }

  return { start, end }
}

export function auditAndSanitizeResumeContent(content: ResumeContent): ResumeContent {
  // 1. Basics Audit
  if (content.basics.name) {
    content.basics.name = cleanCandidateName(content.basics.name) || content.basics.name
  }

  if (content.basics.email) {
    content.basics.email = content.basics.email.trim().toLowerCase()
  }

  if (content.basics.phone) {
    content.basics.phone = sanitizePhone(content.basics.phone)
  }

  if (content.basics.url) {
    content.basics.url = sanitizeUrl(content.basics.url)
  }

  if (content.basics.profiles) {
    for (const p of content.basics.profiles) {
      if (p.url) p.url = sanitizeUrl(p.url)
    }
  }

  // 2. Work Audit
  if (content.work) {
    for (const w of content.work) {
      const dates = validateDateRangeOrder(w.startDate, w.endDate)
      w.startDate = dates.start || ''
      w.endDate = dates.end || ''
      if (w.url) w.url = sanitizeUrl(w.url)
    }
  }

  // 3. Education Audit
  if (content.education) {
    for (const e of content.education) {
      const dates = validateDateRangeOrder(e.startDate, e.endDate)
      e.startDate = dates.start || ''
      e.endDate = dates.end || ''
    }
  }

  // 4. Projects Audit
  if (content.projects) {
    for (const p of content.projects) {
      const dates = validateDateRangeOrder(p.startDate, p.endDate)
      p.startDate = dates.start || ''
      p.endDate = dates.end || ''
      if (p.url) p.url = sanitizeUrl(p.url)
    }
  }

  return content
}
