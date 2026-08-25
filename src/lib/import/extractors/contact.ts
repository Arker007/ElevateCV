import { LayoutBlock } from '../domain/blocks'
import { FieldValue } from '../domain/confidence'
import { cleanCandidateName } from '../normalization/sanity'

export interface ExtractedContact {
  name: FieldValue<string>
  label: FieldValue<string>
  email: FieldValue<string>
  phone: FieldValue<string>
  location: FieldValue<string>
  linkedin: FieldValue<string>
  github: FieldValue<string>
  url: FieldValue<string>
}

export function extractContact(headerBlocks: LayoutBlock[]): ExtractedContact {
  let name: string | null = null
  let label: string | null = null
  let email: string | null = null
  let phone: string | null = null
  let location: string | null = null
  let linkedin: string | null = null
  let github: string | null = null
  let url: string | null = null

  const emailRegex = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i
  const phoneRegex = /(?:(?:\+\d{1,3}[\s-]?)?(?:\(?\d{2,5}\)?[\s-]?)?\d{3,5}[\s-]?\d{3,5}(?:[\s-]?\d{1,5})?|\+?\d{10,13})/
  const linkedinRegex = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/(?:in|pub)\/([a-zA-Z0-9_-]+)/i
  const githubRegex = /(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9_-]+)/i
  const urlRegex = /(?:https?:\/\/)?(?:www\.)?[a-zA-Z0-9-]+\.(?:dev|io|com|org|me|in|app|co|ai)(?:\/[^\s|,]*)?/i

  const locationRegexes = [
    // City, State/Region/Country (e.g., Gandhinagar, Gujarat or San Francisco, CA)
    /([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+)*,\s*(?:[A-Z]{2}\b|[A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+)*))/i,
    // Pin/Zip code locations (e.g. Gujarat, India - 382030 or New York, NY 10001)
    /([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+)*,\s*[A-Z][a-zA-Z.'-]+\s*-\s*\d{5,6})/i,
  ]

  for (const block of headerBlocks) {
    for (let i = 0; i < block.lines.length; i++) {
      const line = block.lines[i]
      const text = line.text.trim()
      if (!text) continue

      // Ignore document titles
      if (/^(curriculum\s*vitae|resume|biodata|bio-data|c\.?v\.?|page\s*\d+(\s*of\s*\d+)?)$/i.test(text)) {
        continue
      }

      // Email
      if (!email) {
        const eMatch = text.match(emailRegex)
        if (eMatch) email = eMatch[1]
      }

      // Phone
      if (!phone) {
        // Filter out dates before trying phone regex
        if (!/(?:19|20)\d{2}\s*[-–—]\s*(?:19|20)\d{2}/.test(text)) {
          const pMatch = text.match(phoneRegex)
          if (pMatch && pMatch[0].replace(/\D/g, '').length >= 10) {
            phone = pMatch[0].trim()
          }
        }
      }

      // LinkedIn
      if (!linkedin) {
        const lMatch = text.match(linkedinRegex)
        if (lMatch) {
          linkedin = lMatch[0].startsWith('http') ? lMatch[0] : `https://${lMatch[0]}`
        }
      }

      // GitHub
      if (!github) {
        const gMatch = text.match(githubRegex)
        if (gMatch) {
          github = gMatch[0].startsWith('http') ? gMatch[0] : `https://${gMatch[0]}`
        }
      }

      // Personal URL
      if (!url && !text.includes('linkedin.com') && !text.includes('github.com')) {
        const uMatch = text.match(urlRegex)
        if (uMatch && !text.includes('@')) {
          url = uMatch[0].startsWith('http') ? uMatch[0] : `https://${uMatch[0]}`
        }
      }

      // Location
      if (!location && !text.includes('@')) {
        for (const locRe of locationRegexes) {
          const locMatch = text.match(locRe)
          if (locMatch && !locMatch[1].includes('@') && !phoneRegex.test(locMatch[1])) {
            location = locMatch[1].trim()
            break
          }
        }
      }

      // Candidate Name Extraction
      // Look for relative level 5 (Name tier) or bold header without contact symbols
      if (!name && (line.style.relativeLevel >= 4 || line.style.isBold)) {
        let nameCandidate = text
        if (nameCandidate.toLowerCase().startsWith('name:')) {
          nameCandidate = nameCandidate.slice(5).trim()
        }

        if (
          !nameCandidate.includes('@') &&
          !nameCandidate.includes('|') &&
          !nameCandidate.includes('/') &&
          !phoneRegex.test(nameCandidate) &&
          nameCandidate.length >= 2 &&
          nameCandidate.length <= 45
        ) {
          const cleaned = cleanCandidateName(nameCandidate)
          if (cleaned.length >= 2 && cleaned.split(/\s+/).length <= 4) {
            name = cleaned
          }
        }
      } else if (name && !label && line.style.relativeLevel <= 3 && text.length < 60 && !text.includes('@') && !phoneRegex.test(text) && !location) {
        if (!text.includes('|') && !text.includes(',')) {
          label = text.trim()
        }
      }
    }
  }

  return {
    name: {
      value: name,
      raw: name || undefined,
      confidence: name ? 0.95 : 0,
      evidence: name ? ['Top header block with prominent font hierarchy level'] : [],
    },
    label: {
      value: label,
      raw: label || undefined,
      confidence: label ? 0.85 : 0,
      evidence: label ? ['Header subtitle following candidate name'] : [],
    },
    email: {
      value: email,
      raw: email || undefined,
      confidence: email ? 0.99 : 0,
      evidence: email ? ['Matched standard email pattern in header'] : [],
    },
    phone: {
      value: phone,
      raw: phone || undefined,
      confidence: phone ? 0.95 : 0,
      evidence: phone ? ['Matched international phone pattern'] : [],
    },
    location: {
      value: location,
      raw: location || undefined,
      confidence: location ? 0.85 : 0,
      evidence: location ? ['Matched City, Region/Country pattern'] : [],
    },
    linkedin: {
      value: linkedin,
      raw: linkedin || undefined,
      confidence: linkedin ? 0.98 : 0,
      evidence: linkedin ? ['Matched LinkedIn profile URL pattern'] : [],
    },
    github: {
      value: github,
      raw: github || undefined,
      confidence: github ? 0.98 : 0,
      evidence: github ? ['Matched GitHub profile URL pattern'] : [],
    },
    url: {
      value: url,
      raw: url || undefined,
      confidence: url ? 0.90 : 0,
      evidence: url ? ['Matched personal website URL'] : [],
    },
  }
}
