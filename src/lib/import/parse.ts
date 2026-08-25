/**
 * Deterministic, GenAI-free field extraction over the layout graph → ElevateCV's
 * ResumeContent. v1 targets clean single/standard-column resumes: header
 * (name + international contacts + links), Summary, Experience, Education,
 * Skills, Projects. Every field is regex/lexicon/geometry-derived — no network,
 * no model. v2 adds OCR + multi-column reading order on the same graph.
 */
import { uid } from '@/shared/utils'
import type { ResumeContent } from '@/core/types/document'
import type { Line, LayoutGraph } from './layoutGraph'

/* ----------------------------------------------------------- section ontology */

// Section heading phrases, anchored to the START of a line so a heading is
// recognised even when trailing text follows (e.g. a template's
// "WORK EXPERIENCE (your most impressive roles)" or "SKILLS: ...").
// NB: inter-word gaps use \s* (not \s+) because some PDFs drop the space between
// words on extraction ("WORK EXPERIENCE" → "WORKEXPERIENCE", "TECHNICAL SKILLS"
// → "TECHNICALSKILLS"); headings must still be recognised.
const HEAD_PHRASES: { key: string; re: RegExp }[] = [
  {
    key: 'work',
    re: /^(work\s*experience|professional\s*experience|employment(\s*history)?|work\s*history|experience|career(\s*history)?|professional\s*background|relevant\s*experience|internships?|practical\s*experience)\b/i,
  },
  {
    key: 'education',
    re: /^(education|academic\s*(background|history|record|qualifications?|credentials?|degrees?|preparation|details)|academic\s+education|qualifications?|educational\s*qualifications?|scholastic\s*record|coursework|relevant\s*coursework)\b/i,
  },
  {
    key: 'skills',
    re: /^(technical\s*skills|core\s*(skills|competenc\w*)|key\s*skills|skills(\s*[,&].*)?|technolog\w*|tech(nical)?\s*stack|technical\s*expertise|tools\s*(&|and)\s*platforms|technologies\s*(&|and)\s*tools|soft\s*skills|expertise|areas\s*of\s*expertise|competenc\w*|proficienc\w*|programming\s*languages?|tools\s*(&|and)\s*technologies|instruments?)\b/i,
  },
  { key: 'projects', re: /^(projects?|personal\s*projects|key\s*projects|selected\s*projects|academic\s*projects?|major\s*projects|side\s*projects|portfolio|featured\s*projects)\b/i },
  { key: 'certificates', re: /^(certifications?(\s*[,&].*)?|licen[sc]es?|certificates?|courses\s*(&|and)\s*certifications?|certifications?\s*(&|and)\s*licen[sc]es?|licen[sc]es?\s*(&|and)\s*certifications?)\b/i },
  { key: 'awards', re: /^(awards?(\s*[,&].*)?|honou?rs|achievements|accomplishments|key\s*achievements|honors\s*(&|and)\s*awards|scholastic\s*achievements)\b/i },
  { key: 'publications', re: /^(publications?|research(\s*papers?)?|conference\s*papers?)\b/i },
  { key: 'volunteer', re: /^(volunteer\w*|community\s*service|social\s*work|leadership\s*(&|and)\s*volunteering)\b/i },
  { key: 'languages', re: /^(languages?(\s*known|\s*proficiency)?|known\s*languages?|language\s*skills)\b/i },
  { key: 'interests', re: /^(interests|hobbies(\s*(&|and)\s*interests)?|extracurricular\s*interests)\b/i },
  { key: 'references', re: /^(references?|referees?)\b/i },
  { key: 'summary', re: /^(summary|professional\s*summary|profile|objective|career\s*objective|executive\s*summary|about(\s*me)?|career\s*profile)\b/i },
  { key: 'custom:Declaration', re: /^(declarations?|confirmatory\s*declaration|declaration\s*of\s*truth|self\s*declaration|undertaking)\b/i },
  { key: 'custom:Personal Details', re: /^(personal\s*(details|information|profile|data|dossier)|bio\s*data|biodata)\b/i },
  { key: 'custom:Training', re: /^(training(\s*(&|and)\s*certifications?)?|workshops?|vocational\s*training|industrial\s*training)\b/i },
  { key: 'custom:Activities', re: /^((extra|co)[-\s]?curricular\s*activities|activities|leadership(\s*experience)?|student\s*activities)\b/i },
  { key: 'custom:Memberships', re: /^(memberships?|affiliations?|professional\s*memberships?|professional\s*affiliations?|associations?)\b/i },
  { key: 'custom:Patents', re: /^(patents?|intellectual\s*property)\b/i },
  { key: 'custom:Strengths', re: /^(key\s*strengths|strengths|core\s*strengths)\b/i },
  { key: 'custom:Additional Information', re: /^(additional\s*(information|details|notes)|miscellaneous|other\s*information)\b/i },
]

interface Section {
  key: string // canonical key, or 'header' for the top block
  title: string
  lines: Line[]
}

// Contained-keyword fallback for short heading-like lines whose keyword isn't at
// the very start ("Relevant Experience", "Core Competencies", "Areas of Expertise").
const CONTAIN_KEYWORDS: { key: string; re: RegExp }[] = [
  { key: 'work', re: /\b(experience|employment|work history)\b/i },
  { key: 'education', re: /\beducation\b/i },
  { key: 'skills', re: /\b(skills|competenc\w*|expertise|technolog\w*|proficienc\w*)\b/i },
  { key: 'projects', re: /\bprojects?\b/i },
  { key: 'certificates', re: /\b(certificat\w*|licen[sc]e)\b/i },
  { key: 'awards', re: /\b(awards?|honou?rs|accomplishments|achievements)\b/i },
  { key: 'publications', re: /\bpublications?\b/i },
  { key: 'languages', re: /\blanguages?\b/i },
  { key: 'interests', re: /\b(interests|hobbies)\b/i },
  { key: 'references', re: /\b(references?|referees?)\b/i },
  { key: 'summary', re: /\b(summary|objective)\b/i },
  { key: 'custom:Declaration', re: /\b(declaration)\b/i },
  { key: 'custom:Personal Details', re: /\b(personal details|personal information|biodata)\b/i },
  { key: 'custom:Training', re: /\b(training|workshops?)\b/i },
  { key: 'custom:Activities', re: /\b(curricular activities|extracurricular)\b/i },
  { key: 'custom:Memberships', re: /\b(memberships?|affiliations?)\b/i },
  { key: 'custom:Patents', re: /\bpatents?\b/i },
]

/** Does the line BEGIN with several capital letters? (e.g. "WORK EXPERIENCE") */
const startsAllCaps = (t: string): boolean => /^[A-Z][A-Z][A-Z &/,'’-]+/.test(t)

/**
 * A line is a section heading when it starts with a known section keyword AND is
 * set off as a heading — either a short, styled line (caps / bold / larger), OR
 * a line whose leading words are ALL-CAPS (which catches headings that carry
 * trailing text and headings on PDFs where pdf.js loses the bold flag).
 * Names, job titles and company names (no leading keyword) stay as content.
 */
function headingKey(line: Line, g: LayoutGraph, styledHeadingSeen = false, plainHeadingHeight = 0): string | null {
  const t = line.text.replace(/[:•·]\s*$/, '').trim()
  if (/@|https?:|\.com\b/.test(t)) return null // contact lines aren't headings
  
  // Explicit unheaded declaration start check (e.g. "I hereby declare that...", "I solemnly declare...")
  if (/^I(\s+[\w.]+)*\s+hereby\s+declare\b/i.test(t) || /^I\s+solemnly\s+declare\b/i.test(t) || /^I\s+hereby\s+certify\b/i.test(t)) {
    return 'custom:Declaration'
  }

  // Colon prefix headings (e.g. "Languages: English, Spanish", "Technical Skills: ...")
  if (/^([a-z\s&]+)\s*[:—–-]/i.test(line.text)) {
    const prefix = line.text.match(/^([a-z\s&]+)\s*[:—–-]/i)?.[1]?.trim()
    if (prefix && prefix.split(/\s+/).length <= 4) {
      for (const { key, re } of HEAD_PHRASES) {
        if (re.test(prefix)) return key
      }
    }
  }

  const words = t.split(/\s+/)
  const styled = line.upper || line.bold || line.height >= g.bodySize * 1.14
  // Tier 0 — the line is essentially JUST a section name (a plain heading), so
  // accept it even when pdf.js gives no bold flag and it isn't all-caps —
  // UNLESS this document has already established its heading style
  // (2026-08-16): with STYLED headings seen, a plain-case phrase line is
  // body content (aurum's plain "Languages" skill-GROUP label split the
  // skills section); with only PLAIN headings seen, the candidate must at
  // least match their height (technical's headings are lowercase and just
  // 0.6px taller than body — its 9.3px group label must not outrank its
  // 9.9px headings).
  const tier0Allowed =
    styled || (!styledHeadingSeen && (plainHeadingHeight === 0 || line.height >= plainHeadingHeight - 0.35))
  if (words.length <= 3 && !/\d/.test(t) && tier0Allowed) {
    for (const { key, re } of HEAD_PHRASES) {
      if (re.test(t) && t.replace(re, '').replace(/[^a-z]/gi, '').length <= 6) return key
    }
  }
  const shortStyled =
    words.length <= 5 && t.length <= 46 && (line.upper || line.bold || line.height >= g.bodySize * 1.14)
  const caps = startsAllCaps(t)
  if (!shortStyled && !caps) return null
  // 1) keyword at the start (handles trailing text + all-caps headings)
  for (const { key, re } of HEAD_PHRASES) if (re.test(t)) return key
  // 2) short heading-like line with the keyword elsewhere ("Relevant Experience")
  if (shortStyled || (caps && words.length <= 6)) {
    for (const { key, re } of CONTAIN_KEYWORDS) if (re.test(t)) return key
  }
  return null
}

const isNoiseLine = (l: Line): boolean => {
  const s = l.text.trim()
  if (!s) return true
  // Standalone page number markers e.g. "Page 1 of 2", "Page 2", "1 / 2", "- 1 -", "• 1 •"
  if (/^(page\s*\d+(\s*(of|\/|-)\s*\d+)?|\d+\s*(of|\/)\s*\d+|[-•·—–]\s*\d+\s*[-•·—–]|\d+)$/i.test(s)) {
    return true
  }
  // Generic continuation page running header
  if (l.page > 1 && /^(curriculum\s*vitae|resume|cv)$/i.test(s) && l.height < 14) {
    return true
  }
  // Repeated contact information headers on page 2+
  if (
    l.page > 1 &&
    (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(s) ||
      /linkedin\.com\/in\/[\w-]+/i.test(s) ||
      /github\.com\/[\w-]+/i.test(s) ||
      (/\+?\d[\d\s-]{8,}\d/.test(s) && s.length < 35))
  ) {
    return true
  }
  return false
}

export function splitSections(g: LayoutGraph): Section[] {
  const sections: Section[] = [{ key: 'header', title: '', lines: [] }]
  let styledHeadingSeen = false
  let plainHeadingHeight = 0
  for (const line of g.lines) {
    if (isNoiseLine(line)) continue
    const key = headingKey(line, g, styledHeadingSeen, plainHeadingHeight)
    if (key) {
      // Side-label layouts (atelier) render the section label LEFT of the
      // body on the SAME baseline, so extraction merges them into one line
      // and the heading used to swallow the section's first content line
      // (2026-08-16: work lost its first entry, the cert name vanished).
      // When the heading phrase is a PREFIX of a longer line whose
      // remainder reads as content (has lowercase/digits — all-caps
      // residue like "& EMPLOYMENT HISTORY" is part of the heading), the
      // remainder re-enters the new section as its first line, items split
      // at the phrase boundary so run-geometry consumers (chip rows) keep
      // working.
      let contentRest: Line | null = null
      const t = line.text.trim()
      const phrase = HEAD_PHRASES.find((p) => p.key === key)
      const m = phrase ? phrase.re.exec(t) : null
      if (m && m.index === 0 && m[0].length < t.length) {
        const rest = t.slice(m[0].length).replace(/^[\s:•·—–-]+/, '')
        if (rest.length > 3 && /[a-z0-9]/.test(rest)) {
          let cum = 0
          let idx = 0
          for (; idx < line.items.length && cum < m[0].length; idx++) cum += line.items[idx].str.length + 1
          const items = line.items.slice(idx)
          contentRest = { ...line, text: rest, items, x: items[0]?.x ?? line.x }
        }
      }
      const isCustom = key.startsWith('custom:')
      const customName = isCustom ? key.slice('custom:'.length) : ''
      const sectionTitle = customName || (contentRest && m ? m[0] : t).replace(/[:\s]+$/, '')
      
      sections.push({
        key,
        title: sectionTitle,
        lines: contentRest ? [contentRest] : isCustom && !m ? [line] : [],
      })
      if (line.upper || line.bold || line.height >= g.bodySize * 1.14) styledHeadingSeen = true
      else plainHeadingHeight = Math.max(plainHeadingHeight, line.height)
    } else {
      sections[sections.length - 1].lines.push(line)
    }
  }
  return sections
}

/* ------------------------------------------------------------------- patterns */

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
const LINKEDIN_RE = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/(?:in|pub)\/[A-Za-z0-9_-]+\/?/i
const GITHUB_RE = /(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+\/?/i
const URL_RE =
  /(?:https?:\/\/)?(?:www\.)?[A-Za-z0-9-]+\.(?:dev|io|com|net|org|me|co|ai|app|tech|in|uk|page|site|xyz)(?:\/[^\s|,]*)?/i
const LOCATION_RE = /([A-Z][A-Za-z.'-]+(?:[ ][A-Z][A-Za-z.'-]+)*,\s*(?:[A-Z]{2}\b|[A-Z][A-Za-z]+))/
const GPA_RE = /\b([0-4]\.\d{1,2})\s*(?:\/\s*(?:4|5|10)(?:\.0+)?)?\s*(?:GPA|CGPA)?\b/i
const SCORE_RE =
  /(?:\b(?:GPA|CGPA)\s*[:=]?\s*([0-9.]+(?:\s*\/\s*[0-9.]+)?)|([0-1]?\d\.\d{1,2})\s*(?:\/\s*(?:4|5|10)(?:\.0+)?)?\s*(?:GPA|CGPA)\b|([0-1]?\d\.\d{1,2})\s*(?:CGPA|GPA)\b|\b([0-4]\.\d{1,2})\s*(?:\/\s*(?:4|5|10)(?:\.0+)?)?\b|\b(\d{1,2}(?:\.\d+)?%))/i

const MONTH =
  '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*|january|february|march|april|may|june|july|august|september|october|november|december|spring|summer|fall|autumn|winter|q[1-4]'
const YEAR = '(?:19|20)\\d{2}'
const DATE_TOK = `(?:(?:${MONTH})\\.?\\s*'?)?(?:\\d{1,2}[/.\\-]\\s*)?${YEAR}(?:[/.\\-]\\d{1,2})?`
const PRESENT = '(?:present|current|now|ongoing|to date|till date|today)'
const RANGE_RE = new RegExp(
  `(?:from\\s+|since\\s+)?(${DATE_TOK})\\s*(?:[\\u2012-\\u2015~-]|to|\\bto\\b|until)\\s*(${DATE_TOK}|${PRESENT})`,
  'i'
)
const SINGLE_DATE_RE = new RegExp(DATE_TOK, 'i')
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** "Jan 2020" / "01/2020" / "2020.05" / "2020" → "YYYY-MM" or "YYYY"; "Present" → "". */
function normDate(tok: string): string {
  const s = (tok || '').trim()
  if (!s || new RegExp(`^${PRESENT}$`, 'i').test(s)) return ''

  // Format: YYYY.MM or YYYY-MM or YYYY/MM
  const ymd = s.match(/\b((?:19|20)\d{2})[./\-](\d{1,2})\b/)
  if (ymd) {
    const y = ymd[1]
    const m = parseInt(ymd[2], 10)
    if (m >= 1 && m <= 12) return `${y}-${String(m).padStart(2, '0')}`
  }

  // Format: MM.YYYY or MM/YYYY or MM-YYYY
  const myd = s.match(/\b(\d{1,2})[./\-]((?:19|20)\d{2})\b/)
  if (myd) {
    const m = parseInt(myd[1], 10)
    const y = myd[2]
    if (m >= 1 && m <= 12) return `${y}-${String(m).padStart(2, '0')}`
  }

  const year = s.match(/(?:19|20)\d{2}/)?.[0]
  if (!year) return ''
  const mName = s.toLowerCase().match(MONTH)?.[0]
  let mm = mName ? MONTHS.indexOf(mName.slice(0, 3)) + 1 : 0
  if (!mm) {
    const numeric = s.match(/\b(\d{1,2})[/.\-]/)
    if (numeric) mm = parseInt(numeric[1], 10)
  }
  return mm >= 1 && mm <= 12 ? `${year}-${String(mm).padStart(2, '0')}` : year
}

/** Extract a date range from a string; returns the residual text too. */
function pullDates(text: string): { start: string; end: string; present: boolean; rest: string } {
  const m = text.match(RANGE_RE)
  if (m) {
    const present = new RegExp(PRESENT, 'i').test(m[2])
    return { start: normDate(m[1]), end: present ? '' : normDate(m[2]), present, rest: text.replace(m[0], '').trim() }
  }
  const s = text.match(SINGLE_DATE_RE)
  if (s) return { start: normDate(s[0]), end: '', present: false, rest: text.replace(s[0], '').trim() }
  return { start: '', end: '', present: false, rest: text }
}

const cleanEdge = (s: string) => s.replace(/^[\s|·•,–—-]+|[\s|·•,–—-]+$/g, '').trim()
const isBullet = (s: string) => /^[•‣▪●■·⁃∙*\-–—►▸]\s+/.test(s) || /^[•‣▪●■·⁃∙►▸]/.test(s)
const stripBullet = (s: string) => s.replace(/^[•‣▪●■·⁃∙*►▸]+\s*|^[-–—]\s+/, '').trim()
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// Multi-word city prefixes so "San Francisco" / "Mountain View" stay whole.
const CITY_PREFIX = /^(san|los|las|new|santa|fort|st\.?|saint|north|south|east|west|el|la|mount|mountain|lake|cape|port)$/i

/**
 * Pull just the trailing "City, ST" (or "City, Country") off a line, returning
 * the remainder — so "Vertex Labs San Francisco, CA" → loc "San Francisco, CA",
 * rest "Vertex Labs". The greedy header LOCATION_RE would otherwise swallow the
 * company too. Two-letter region codes are always accepted; a spelled-out region
 * needs a multi-word city to avoid eating phrases like "Manager, Engineering".
 */
function pullLocation(text: string): { location: string; rest: string } {
  const m = text.match(/,\s*([A-Z]{2}|[A-Z][a-z]{2,})\b\.?\s*$/)
  if (!m || m.index == null) return { location: '', rest: text }
  const region = m[1]
  const isCode = /^[A-Z]{2}$/.test(region)
  const before = text.slice(0, m.index).replace(/[\s|·•,–—-]+$/, '')
  const words = before.split(/\s+/).filter(Boolean)
  if (!words.length || !/^[A-Z]/.test(words[words.length - 1])) return { location: '', rest: text }
  
  // If the whole before string consists of 1-3 title-cased words (ignoring leading bullet/delimiter),
  // treat the whole thing as the city.
  const cleanWords = before.replace(/^[\s|·•,–—-]+/, '').split(/\s+/).filter(Boolean)
  let cityWords: string[] = []
  if (cleanWords.length <= 3 && cleanWords.every((w) => /^[A-Z]/.test(w))) {
    cityWords = cleanWords
  } else {
    cityWords = [words[words.length - 1]]
    if (words.length >= 2 && CITY_PREFIX.test(words[words.length - 2])) cityWords.unshift(words[words.length - 2])
  }
  if (!isCode && cityWords.length < 2) return { location: '', rest: text } // guard against non-locations
  const city = cityWords.join(' ')
  const rest = words.slice(0, words.length - cityWords.length).join(' ')
  return { location: `${city}, ${region}`, rest: cleanEdge(rest) }
}

/* -------------------------------------------------------------- header fields */

// Section labels and monograms masquerade as names in some templates' headers.
const NOT_A_NAME =
  /^(contact(\s*(info|information|details))?|profile|summary|objective|about(\s*me)?|skills?|experience|education|resume|cv|curriculum\s*vitae|projects?|certifications?|references?)\.?$/i

/**
 * Trim a name line that over-captured trailing non-name tokens (a website,
 * handle, or role that shared the visual row), e.g. "Alex Morgan alexmorgan.dev"
 * → "Alex Morgan". Keeps the leading run of plain name tokens.
 */
function cleanName(t: string): string {
  const toks = cleanEdge(t).split(/\s+/)
  const out: string[] = []
  for (let tok of toks) {
    tok = tok.replace(/[,|]+$/, '')
    if (/@|https?:|\.[a-z]{2,}$|\d/i.test(tok)) break
    if (!/^[A-Za-z][A-Za-z.'\u2019-]*$/.test(tok)) break
    out.push(tok)
    if (out.length >= 4) break
  }
  const s = out.join(' ').trim()
  return s.length >= 2 ? s : cleanEdge(t)
}

function scoreName(line: Line): number {
  const t = line.text.trim()
  if (NOT_A_NAME.test(t)) return -10
  // A single short all-letters token is a logo monogram ("DS"), not a name.
  const wordArr = t.split(/\s+/)
  if (wordArr.length === 1 && t.replace(/[^A-Za-z]/g, '').length <= 2) return -5
  let s = 0
  if (/^[A-Za-z][A-Za-z .'-]+$/.test(t)) s += 3
  if (line.bold) s += 1
  if (/@/.test(t)) s -= 6
  if (/\d/.test(t)) s -= 4
  if (/https?:|\.com|linkedin|github/i.test(t)) s -= 6
  if (/,/.test(t)) s -= 2
  if (wordArr.length >= 2 && wordArr.length <= 4) s += 2
  if (t.length > 38) s -= 3
  return s
}

/**
 * Recover a name merged onto one line with a trailing title, by taking the
 * leading run of ALL-CAPS tokens before the first mixed-case word — e.g.
 * "AKSHAY R Incident Response Consultant" → "AKSHAY R". Returns '' if the line is
 * wholly caps (no title to split off) or doesn't start with a caps name.
 */
function leadingCapsName(t: string): string {
  const toks = t.trim().split(/\s+/)
  const name: string[] = []
  for (const tok of toks) {
    if (/^[A-Z][A-Z.'’-]*$/.test(tok) || /^[A-Z]\.?$/.test(tok)) name.push(tok)
    else break
  }
  if (name.length >= 2 && name.length <= 4 && name.length < toks.length) {
    const s = name.join(' ')
    if (s.length <= 32) return s
  }
  return ''
}

function parseHeader(header: Line[], content: ResumeContent) {
  const b = content.basics
  const blob = header.map((l) => l.text).join('  ·  ')

  b.email =
    header
      .map((l) => l.text)
      .join(' ')
      .match(EMAIL_RE)?.[0] ?? ''
  // phone: international — longest digit-run (9–15 digits) that isn't a year/ZIP
  const phoneCands = (blob.match(/\+?\(?\d[\d().\-\s]{7,}\d/g) || [])
    .map((p) => p.trim())
    .filter((p) => {
      const digits = p.replace(/\D/g, '')
      return digits.length >= 9 && digits.length <= 15
    })
  b.phone = phoneCands.sort((a, b2) => b2.replace(/\D/g, '').length - a.replace(/\D/g, '').length)[0] ?? ''

  const linkedin = blob.match(LINKEDIN_RE)?.[0]
  const github = blob.match(GITHUB_RE)?.[0]
  const profiles: { id: string; network: string; username: string; url: string }[] = []
  const httpify = (u: string) => (/^https?:\/\//.test(u) ? u : 'https://' + u.replace(/^\/+/, ''))
  if (linkedin) profiles.push({ id: uid(), network: 'LinkedIn', username: '', url: httpify(linkedin) })
  if (github) profiles.push({ id: uid(), network: 'GitHub', username: '', url: httpify(github) })
  if (profiles.length) b.profiles = profiles
  // personal site = a URL that isn't an email/linkedin/github
  const urls = (blob.match(new RegExp(URL_RE, 'gi')) || []).filter(
    (u) => !/linkedin|github/i.test(u) && !blob.includes('@' + u.replace(/^https?:\/\//, ''))
  )
  if (urls[0]) b.url = httpify(urls[0])

  const locM = blob.match(LOCATION_RE)
  if (locM) {
    const [city, region] = locM[1].split(',').map((s) => s.trim())
    b.location = { city, region }
  }

  // name = highest-scoring header line (ties broken by font size, then order)
  const named = [...header]
    .map((l, i) => ({ l, i, s: scoreName(l) }))
    .filter((x) => x.s > 0)
    .sort((a, c) => c.s - a.s || c.l.height - a.l.height || a.i - c.i)[0]
  if (named) {
    b.name = cleanName(named.l.text)
    // headline = the nearest following non-contact, letter-ish header line
    const after = header.slice(named.i + 1).find((l) => {
      const t = l.text
      return (
        /[A-Za-z]/.test(t) &&
        !EMAIL_RE.test(t) &&
        !/\d{3}/.test(t) &&
        !/https?:|\.com|,\s*[A-Z]{2}\b/.test(t) &&
        t.length <= 60
      )
    })
    if (after) b.label = cleanEdge(after.text)
  }

  // Recover a name merged with a trailing role on one line (e.g. ALL-CAPS
  // "AKSHAY R Incident Response Consultant") when no clean name line was found
  // or the chosen one still carries title text.
  if (!b.name || b.name.length > 32 || /[,|]/.test(b.name)) {
    for (let i = 0; i < Math.min(header.length, 3); i++) {
      const ln = leadingCapsName(header[i].text)
      if (!ln) continue
      b.name = ln
      if (!b.label) {
        const rest = cleanEdge(header[i].text.slice(ln.length))
        const next = header[i + 1]
        if (rest && rest.length <= 50) b.label = rest
        else if (
          next &&
          /[A-Za-z]/.test(next.text) &&
          !EMAIL_RE.test(next.text) &&
          !/\d{3}/.test(next.text) &&
          next.text.length <= 80
        )
          b.label = cleanEdge(next.text)
      }
      break
    }
  }
}

/**
 * Recover any basics the header pass missed — the name/contact block often sits
 * outside the "header" section on two-column résumés (a sidebar heading can come
 * first in reading order), so fall back to scanning the whole document. Only
 * fills fields that are still empty, so a header hit always wins.
 */
function recoverMissingBasics(content: ResumeContent, allLines: Line[], g: LayoutGraph) {
  const b = content.basics
  const blob = allLines.map((l) => l.text).join('  \u00b7  ')
  if (!b.email) b.email = blob.match(EMAIL_RE)?.[0] ?? ''
  if (!b.phone) {
    const cands = (blob.match(/\+?\(?\d[\d().\-\s]{7,}\d/g) || [])
      .map((x) => x.trim())
      .filter((x) => {
        const d = x.replace(/\D/g, '')
        return d.length >= 9 && d.length <= 15
      })
    b.phone = cands.sort((a, c) => c.replace(/\D/g, '').length - a.replace(/\D/g, '').length)[0] ?? ''
  }
  const httpify = (u: string) => (/^https?:\/\//.test(u) ? u : 'https://' + u.replace(/^\/+/, ''))
  if (!b.profiles || !b.profiles.length) {
    const linkedin = blob.match(LINKEDIN_RE)?.[0]
    const github = blob.match(GITHUB_RE)?.[0]
    const profiles: { id: string; network: string; username: string; url: string }[] = []
    if (linkedin) profiles.push({ id: uid(), network: 'LinkedIn', username: '', url: httpify(linkedin) })
    if (github) profiles.push({ id: uid(), network: 'GitHub', username: '', url: httpify(github) })
    if (profiles.length) b.profiles = profiles
  }
  if (!b.location || (!b.location.city && !b.location.region)) {
    const locM = blob.match(LOCATION_RE)
    if (locM) {
      const [city, region] = locM[1].split(',').map((x) => x.trim())
      b.location = { city, region }
    }
  }
  if (!b.name) {
    // The name is almost always the LARGEST text near the top. Require a clean
    // 2–4 token name shape (no colon/comma/digits) so a skills line like
    // "Languages: TypeScript" or a heading can never be mistaken for it.
    const NAME_SHAPE = /^[A-Za-z][A-Za-z.'’-]+(?: [A-Za-z][A-Za-z.'’-]+){1,3}$/
    // Scan the whole first page (not just reading-order-early lines): on a
    // two-column résumé the name sits in the main column, after the sidebar in
    // reading order, but it is the LARGEST text on the page. Pick biggest font,
    // tie-break topmost.
    const firstPage = allLines[0]?.page ?? 0
    const cands = allLines
      .filter((l) => (l.page ?? 0) === firstPage)
      .map((l) => ({ l, clean: cleanName(l.text) }))
      .filter((x) => NAME_SHAPE.test(x.clean) && !headingKey(x.l, g) && !NOT_A_NAME.test(x.clean))
      .sort((a, c) => c.l.height - a.l.height || a.l.top - c.l.top)
    if (cands[0]) b.name = cands[0].clean
  }
}

/* ------------------------------------------------------------- entry grouping */

const sectionLeftX = (lines: Line[]): number => (lines.length ? Math.min(...lines.map((l) => l.x)) : 0)

/**
 * A line is a highlight (bullet) if it carries a bullet glyph OR is indented past
 * the section's left margin. Many résumés — including ElevateCV's own export —
 * render bullets via a hanging indent with no glyph in the text layer, so
 * indentation is the only reliable signal.
 */
function makeIsHighlight(lines: Line[], g: LayoutGraph): (l: Line) => boolean {
  const leftX = sectionLeftX(lines)
  const indent = Math.max(4, g.bodySize * 0.5)
  return (l: Line) => isBullet(l.text) || l.x > leftX + indent
}

/**
 * Rejoin wrapped bullet lines into whole bullets. A PDF wraps one bullet across
 * several lines, each surfacing as its own Line — so "…dashboards in Power BI to"
 * + "monitor SLA compliance…" is really one bullet. A continuation is a highlight
 * with no bullet glyph that follows a bullet which didn't end at a sentence
 * boundary (or, when the résumé uses glyph bullets, any glyph-less highlight).
 */
function mergeHighlights(lines: Line[]): string[] {
  const raw = lines.map((l) => ({ glyph: isBullet(l.text), text: stripBullet(l.text) }))
  const anyGlyph = raw.some((r) => r.glyph)
  const endsSentence = (s: string) => /[.!?:;][)"'”’]?$/.test(s.trim())
  const anyTerminal = raw.some((r) => endsSentence(r.text))
  const out: string[] = []
  for (const r of raw) {
    const prev = out[out.length - 1]
    const continuation = prev !== undefined && !r.glyph && (anyGlyph || (anyTerminal && !endsSentence(prev)))
    if (continuation) out[out.length - 1] = `${prev} ${r.text}`.replace(/\s+/g, ' ').trim()
    else if (r.text) out.push(r.text)
  }
  return out.map(esc)
}

/**
 * Split a section's lines into entries (one per job / degree).
 *
 * When the section has ≥2 dated headers (the usual case), segment by DATE: each
 * job has one date range, so a new entry starts at a dated header line once the
 * current entry already owns one — and the 1–2 plain header lines immediately
 * before that date (the company/title that sits above it) are carried into the
 * new entry. This is far more robust on dense / multi-column / multi-page resumes
 * than vertical-gap heuristics, which shatter one job into many fragments.
 *
 * With no reliable dates, fall back to conservative gap/heading splitting (no raw
 * column/page-break splits, which over-segment).
 */
function toEntries(lines: Line[], g: LayoutGraph): Line[][] {
  const isHL = makeIsHighlight(lines, g)
  const isDatedHeader = (l: Line) => !isHL(l) && RANGE_RE.test(l.text)
  const datedHeaders = lines.filter(isDatedHeader).length

  if (datedHeaders >= 2) {
    const entries: Line[][] = []
    let cur: Line[] = []
    let curDated = false
    for (const line of lines) {
      if (isDatedHeader(line) && curDated && cur.length) {
        // Carry up to 2 trailing plain header lines (company/title above the date)
        // into the new entry instead of leaving them on the previous one.
        const carry: Line[] = []
        while (
          cur.length &&
          carry.length < 2 &&
          !isHL(cur[cur.length - 1]) &&
          !RANGE_RE.test(cur[cur.length - 1].text)
        ) {
          carry.unshift(cur.pop()!)
        }
        entries.push(cur)
        cur = carry
        curDated = false
      }
      cur.push(line)
      if (isDatedHeader(line)) curDated = true
    }
    if (cur.length) entries.push(cur)
    return entries
  }

  // Fallback: split on a clear vertical gap or a bold header after bullets only.
  const entries: Line[][] = []
  let cur: Line[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const prev = lines[i - 1]
    const sameStream = prev && line.page === prev.page && line.col === prev.col
    const bigGap = sameStream && line.top - prev.top > g.lineGap * 1.8
    const boldHeader = prev && cur.length && !isHL(line) && line.bold && isHL(prev)
    if (cur.length && (bigGap || boldHeader)) {
      entries.push(cur)
      cur = []
    }
    cur.push(line)
  }
  if (cur.length) entries.push(cur)
  return entries
}

const ROLE_LABEL = /^(role|title|designation|position|job\s*title)$/i
const COMPANY_LABEL = /^(client|clients|company|employer|organi[sz]ation|firm|account)$/i
// Strong signals that an unlabelled header line is the employer, not the job title.
const COMPANY_HINT =
  /\b(inc|ltd|llc|llp|pvt|corp|gmbh|consultanc\w*|services|technolog\w*|solutions|systems|enterprises|university|college|institute|infotech)\b/i
const DATE_FRAGMENT = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*\d{0,4}$/i

/**
 * Decide which header line is the job title vs the employer. Honours explicit
 * "Role:" / "Client:" / "Company:" labels (stripping them), and otherwise takes
 * the first two unlabelled lines — swapping them when the first is clearly a
 * company name and the second isn't (so "Tata Consultancy Services" + "Data
 * Analyst" reads role-first). Leftover labelled lines (Environment:, Project:…)
 * become the entry summary; stray date fragments are dropped.
 */
function assignRoleCompany(headerLines: string[]): { position: string; name: string; summary: string } {
  let position = '',
    name = ''
  let posLabelled = false,
    nameLabelled = false
  const rest: string[] = []
  const unlabelled: string[] = []
  for (const hl of headerLines) {
    const m = hl.match(/^([A-Za-z][A-Za-z /&]{1,22}?)\s*:\s*(.+)$/)
    const label = m ? m[1].trim() : ''
    if (m && ROLE_LABEL.test(label)) {
      if (!position) {
        position = m[2].trim()
        posLabelled = true
      }
    } else if (m && COMPANY_LABEL.test(label)) {
      if (!name) {
        name = m[2].trim()
        nameLabelled = true
      }
    } else if (m) {
      rest.push(hl) // other labelled line (Environment:, Project:…) → summary
    } else {
      unlabelled.push(hl)
    }
  }

  // Check if unlabelled lines contain "Title at Company" / "Title | Company"
  if (unlabelled.length === 1 && !position && !name) {
    const single = unlabelled[0]
    const atMatch = single.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i)
    if (atMatch) {
      position = atMatch[1].trim()
      name = atMatch[2].trim()
    } else {
      const pipeMatch = single.match(/^([^|•·]+?)\s*[|•·]\s*(.+)$/)
      if (pipeMatch) {
        position = pipeMatch[1].trim()
        name = pipeMatch[2].trim()
      } else {
        position = single
      }
    }
  } else {
    // Check if line 0 + line 1 is a wrapped position e.g. "Senior Full Stack" + "Software Engineer"
    if (unlabelled.length >= 3 && !posLabelled && !nameLabelled) {
      const isWrapCandidate =
        !COMPANY_HINT.test(unlabelled[0]) &&
        !/[.,;:]$/.test(unlabelled[0]) &&
        (/\b(engineer|developer|designer|manager|consultant|architect|lead|analyst|specialist|officer|associate|intern|director|administrator|scientist)\b/i.test(
          unlabelled[1]
        ) ||
          COMPANY_HINT.test(unlabelled[2]))
      if (isWrapCandidate) {
        position = `${unlabelled[0]} ${unlabelled[1]}`
        name = unlabelled[2]
        rest.push(...unlabelled.slice(3))
      }
    }

    if (!position) {
      for (const u of unlabelled) {
        if (!position) position = u
        else if (!name) name = u
        else rest.push(u)
      }
    }
  }

  // If position still holds a combined "Title at Company" or "Title | Company", split it
  if (position && !posLabelled && !nameLabelled) {
    const atMatch = position.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i)
    if (atMatch) {
      if (name) rest.push(name)
      position = atMatch[1].trim()
      name = atMatch[2].trim()
    } else {
      const pipeMatch = position.match(/^([^|•·]+?)\s*[|•·]\s*(.+)$/)
      if (pipeMatch && !name) {
        position = pipeMatch[1].trim()
        name = pipeMatch[2].trim()
      }
    }
  }

  // Both came from unlabelled lines (position-first assumed) — swap if the title
  // slot actually holds the company name.
  if (!posLabelled && !nameLabelled && position && name && COMPANY_HINT.test(position) && !COMPANY_HINT.test(name)) {
    ;[position, name] = [name, position]
  }
  const summary = rest.filter((s) => !DATE_FRAGMENT.test(s.trim()) && s.trim().length > 2).join(' ')
  return { position, name, summary }
}

function parseWork(lines: Line[], g: LayoutGraph): ResumeContent['work'] {
  const isHL = makeIsHighlight(lines, g)
  return toEntries(lines, g)
    .map((entry) => {
      const hlLines: Line[] = []
      const headerLines: string[] = []
      let start = '',
        end = '',
        location = ''
      for (const line of entry) {
        if (isHL(line)) {
          hlLines.push(line)
          continue
        }
        const d = pullDates(line.text)
        if (d.start && !start) {
          start = d.start
          end = d.end
        }
        let rest = d.rest
        const pl = pullLocation(rest)
        if (pl.location && !location) {
          location = pl.location
          rest = pl.rest
        }
        rest = cleanEdge(rest)
        if (rest) headerLines.push(rest)
      }
      const highlights = mergeHighlights(hlLines)
      const { position, name, summary } = assignRoleCompany(headerLines)
      return {
        id: uid(),
        name,
        position,
        location,
        url: '',
        startDate: start,
        endDate: end,
        summary: summary ? esc(summary) : '',
        highlights,
      }
    })
    .filter((w) => w.position || w.name || w.highlights.length)
}

/** Volunteer entries share the work shape (org, role, dates, bullets) —
 *  parse with the work machinery and remap fields (2026-08-16: the
 *  volunteer section was detected by the splitter but had no parser case,
 *  so the whole section silently vanished on import). */
function parseVolunteer(lines: Line[], g: LayoutGraph): ResumeContent['volunteer'] {
  return parseWork(lines, g).map((w) => ({
    id: uid(),
    organization: w.name,
    position: w.position,
    location: w.location,
    url: '',
    startDate: w.startDate,
    endDate: w.endDate,
    summary: w.summary,
    highlights: w.highlights,
  }))
}

function parseEducation(lines: Line[], g: LayoutGraph): ResumeContent['education'] {
  return toEntries(lines, g)
    .map((entry) => {
      const text = entry.map((l) => l.text).join(' · ')
      const d = pullDates(text)
      const scoreMatch = text.match(SCORE_RE)
      const score = scoreMatch ? (scoreMatch[1] ? `${scoreMatch[1]} CGPA` : scoreMatch[0]) : ''
      
      const rawHeaderLines = entry
        .filter((l) => !isBullet(l.text))
        .map((l) => cleanEdge(pullDates(l.text).rest))
        .filter(Boolean)

      // Expand pipe or bullet-split header segments for tabular education formats
      const headerLines: string[] = []
      for (const hl of rawHeaderLines) {
        const parts = hl.split(/\s*[|•·]\s*|\s{3,}/).map(cleanEdge).filter(Boolean)
        headerLines.push(...parts)
      }

      const degreeLine = headerLines.find((l) =>
        /\b(b\.?s\.?|b\.?a\.?|m\.?s\.?|m\.?a\.?|ph\.?d|bachelor|master|associate|diploma|mba|b\.?tech|m\.?tech|b\.?e\.?|b\.?sc|m\.?sc|doctorate|secondary|higher\s*secondary|cbse|icse)\b/i.test(
          l
        )
      )
      const nonDegree = headerLines.filter((l) => l !== degreeLine && !SCORE_RE.test(l) && !/^\d+$/.test(l))
      const instLine = nonDegree[0] || headerLines.find((l) => l !== degreeLine) || headerLines[0] || ''
      
      // Strip score, then peel trailing location
      const instNoScore = instLine.replace(SCORE_RE, '').trim()
      const plInst = pullLocation(instNoScore)
      const loc = plInst.location || text.match(LOCATION_RE)?.[1] || ''
      return {
        id: uid(),
        institution: (plInst.location ? plInst.rest : instNoScore).trim() || '',
        area: degreeLine ? degreeLine.replace(SCORE_RE, '').trim() : '',
        studyType: '',
        location: loc,
        startDate: d.start,
        endDate: d.end,
        score: score.trim(),
        url: '',
        summary: '',
        courses: [],
      }
    })
    .filter((e) => e.institution || e.area)
}

export function parseSkills(lines: Line[], sectionTitle?: string): ResumeContent['skills'] {
  // Dedupe (case-insensitive), drop junk/sentence-length entries, and cap per
  // group — some ATS-stuffed résumés list hundreds of comma-separated keywords.
  const clean = (arr: string[]): string[] => {
    const seen = new Set<string>()
    const out: string[] = []
    for (const raw of arr) {
      const s = raw.trim()
      if (!s || s.length > 40 || !/[A-Za-z0-9]/.test(s)) continue
      const k = s.toLowerCase()
      if (seen.has(k)) continue
      seen.add(k)
      out.push(s)
      if (out.length >= 40) break
    }
    return out
  }
  // A leftover line only becomes skills if it reads like a keyword list — never
  // prose. Trailing content that merged in from an unrecognised heading
  // (a declaration, "references available on request", personal details) must
  // NOT be shredded into random "skills".
  const NONSKILL =
    /\b(available\s+(up)?on\s+request|references?|declaration|hereby|i\s+declare|date\s+of\s+birth|d\.?o\.?b\.?|marital|nationality|passport|gender|father'?s?\s+name|mother'?s?\s+name|permanent\s+address|current\s+address|languages?\s+known)\b/i
  const looksLikeSkillList = (t: string): boolean => {
    const s = t.trim()
    if (!s || NONSKILL.test(s)) return false
    const words = s.split(/\s+/)
    if (/[.!?]$/.test(s) && words.length > 8) return false // a sentence, not a skill line
    if (/[,;|•·]/.test(s)) return true // a delimited keyword list (incl. stuffed)
    return words.length <= 4 // a lone short term is plausibly one skill
  }
  // Chip rows (2026-08-16 — aurum/obsidian imported skills: [] while every
  // chip sat intact in the layout graph): designed templates render a group
  // name over a row of chips, which extracts as ONE space-separated line
  // the keyword-list test above rightly rejects (no delimiters, >4 words).
  // The chips are still recoverable EXACTLY, because each chip is its own
  // text RUN: >=2 items with every inter-run gap >= 3pt (chip padding,
  // measured ~13pt; style-split prose runs abut at ~0). Keywords come from
  // the runs — multi-word chips survive whole. A 1-3-word plain line
  // directly above a chip row is that group's NAME (held one line; if no
  // chip row follows it falls through to the loose pile as before).
  const isChipRow = (l: Line): boolean => {
    if (!l.items || l.items.length < 2) return false
    for (let i = 1; i < l.items.length; i++) {
      const gapPt = l.items[i].x - (l.items[i - 1].x + l.items[i - 1].width)
      if (gapPt < 3) return false
    }
    return true
  }
  const groupNameish = (t: string): boolean =>
    !!t && t.length <= 30 && !/[,;|•·:]/.test(t) && !/[.!?]$/.test(t) && t.split(/\s+/).length <= 3

  const groups: ResumeContent['skills'] = []
  const loose: string[] = []
  let pendingName: string | null = null

  for (const line of lines) {
    const t = stripBullet(line.text)

    // Check if line contains multiple categories separated by '|' or ';' e.g. "Languages: Python, JS | Frameworks: React, Node"
    const catSegments = t.split(/\s*(?:[|;•·]|\s{3,})\s*(?=[A-Za-z][A-Za-z /&+#.-]{1,28}:)/)
    if (catSegments.length > 1 && catSegments.some((seg) => /^[A-Za-z][A-Za-z /&+#.-]{1,28}:/.test(seg))) {
      if (pendingName) loose.push(pendingName)
      pendingName = null
      for (const seg of catSegments) {
        const sm = seg.match(/^([A-Za-z][A-Za-z /&+#.-]{1,28}):\s*(.+)$/)
        if (sm) {
          const keywords = clean(sm[2].split(/[,;|•·]/))
          if (keywords.length) groups.push({ id: uid(), name: sm[1].trim(), level: '', keywords })
        } else if (looksLikeSkillList(seg)) {
          loose.push(...seg.split(/[,;|•·]/))
        }
      }
      continue
    }

    const m = t.match(/^([A-Za-z][A-Za-z /&+#.-]{1,28}):\s*(.+)$/)
    if (m) {
      if (pendingName) loose.push(pendingName)
      pendingName = null
      const keywords = clean(m[2].split(/[,;|•·]/))
      if (keywords.length) groups.push({ id: uid(), name: m[1].trim(), level: '', keywords })
    } else if (isChipRow(line)) {
      const keywords = clean(line.items.map((it) => it.str))
      if (keywords.length) groups.push({ id: uid(), name: pendingName ?? '', level: '', keywords })
      pendingName = null
    } else if (groupNameish(t)) {
      if (pendingName) loose.push(pendingName)
      pendingName = t
    } else {
      if (pendingName && looksLikeSkillList(t)) {
        const keywords = clean(t.split(/[,;|•·]/))
        if (keywords.length) {
          groups.push({ id: uid(), name: pendingName.trim(), level: '', keywords })
          pendingName = null
          continue
        }
      }
      if (pendingName) loose.push(pendingName)
      pendingName = null
      if (looksLikeSkillList(t)) loose.push(...t.split(/[,;|•·]/))
    }
  }
  if (pendingName) loose.push(pendingName)
  const looseClean = clean(loose)
  if (looseClean.length) {
    const fallbackName =
      sectionTitle && !/^(skills?|key\s*skills)$/i.test(sectionTitle.trim())
        ? sectionTitle.trim()
        : groups.length
          ? 'Additional'
          : 'Skills'
    groups.push({ id: uid(), name: fallbackName, level: '', keywords: looseClean })
  }
  return groups.slice(0, 12)
}

function parseProjects(lines: Line[], g: LayoutGraph): ResumeContent['projects'] {
  const isHL = makeIsHighlight(lines, g)
  return toEntries(lines, g)
    .map((entry) => {
      const hlLines: Line[] = []
      const headerLines: string[] = []
      let start = '',
        end = '',
        url = ''
      for (const line of entry) {
        if (isHL(line)) {
          hlLines.push(line)
          continue
        }
        const d = pullDates(line.text)
        if (d.start && !start) {
          start = d.start
          end = d.end
        }
        let rest = d.rest
        const u = rest.match(URL_RE)
        if (u && !url) {
          url = u[0]
          rest = rest.replace(u[0], '')
        }
        rest = cleanEdge(rest)
        if (rest) headerLines.push(rest)
      }
      const highlights = mergeHighlights(hlLines)
      const [name = '', description = ''] = headerLines
      return {
        id: uid(),
        name,
        description: description ? esc(description) : '',
        url: url ? (/^https?:/.test(url) ? url : 'https://' + url) : '',
        startDate: start,
        endDate: end,
        highlights,
        keywords: [],
      }
    })
    .filter((p) => p.name)
}

/** A line reads as visibly LESS prominent than the line that started its
 *  entry when it lost the bold or lost >0.5px of height — dual signal
 *  because print/real PDFs bake weight into embedded font names (bold flag
 *  works) while native exports normalize names (bold flag is blind) but
 *  render secondary lines smaller. */
const lessProminentThan = (l: Line, start: Line) => !l.bold && (start.bold || l.height < start.height - 0.5)

/** Pulls a trailing bare year ("Engineering Excellence Award 2023") off an
 *  entry title — designed layouts right-align the date, which extraction
 *  merges into the title line's text. */
const pullTrailingYear = (t: string): { text: string; year: string } => {
  const m = t.match(/^(.*?)\s+((?:19|20)\d{2})$/)
  return m ? { text: m[1].trim(), year: m[2] } : { text: t, year: '' }
}

/** Groups section lines into per-entry clusters by vertical gap: the
 *  itemGap between entries is far larger than the line spacing inside one
 *  (same `lineGap * 1.8` rule the work parser's fallback trusts); a page or
 *  column change starts a new cluster since the gap can't be measured
 *  across. */
function clusterByGap(src: Line[], lineGap: number): Line[][] {
  const clusters: Line[][] = []
  let cur: Line[] = []
  for (let i = 0; i < src.length; i++) {
    const l = src[i]
    const prev = src[i - 1]
    const sameStream = prev && l.page === prev.page && l.col === prev.col
    const bigGap = sameStream && l.top - prev.top > lineGap * 1.8
    if (cur.length && (bigGap || !sameStream)) {
      clusters.push(cur)
      cur = []
    }
    cur.push(l)
  }
  if (cur.length) clusters.push(cur)
  return clusters
}

export function parseSimpleList(
  lines: Line[],
  key: 'languages' | 'certificates' | 'awards' | 'interests' | 'publications',
  lineGap = 12
) {
  const text = lines.map((l) => stripBullet(l.text)).filter(Boolean)
  if (key === 'languages') {
    // Non-language statements (declarations, personal metadata, signatures, etc.)
    const NON_LANGUAGE_RE =
      /\b(hereby\s+declare|declaration|true\s+to\s+the\s+best|knowledge\s+and\s+belief|furnish\w*\s+above|statements?\s+(are|is)\s+true|signature|s\/d|d\/o|s\/o|w\/o|father'?s?\s+name|mother'?s?\s+name|date\s+of\s+birth|d\.?o\.?b\.?|marital\s+status|nationality|passport|permanent\s+address|current\s+address|gender|religion|residence)\b|^ *(place|date|signature)\s*:/i
    const out: { id: string; language: string; fluency: string }[] = []
    const rest: string[] = []

    for (const l of lines) {
      let t = stripBullet(l.text).trim()
      if (!t || NON_LANGUAGE_RE.test(t)) continue
      // Strip leading category label if present (e.g. "Languages Known: English, French" or "Languages: ...")
      t = t.replace(/^(languages?(\s*known|\s*proficiency)?|known\s*languages?|language\s*skills)\s*[:•·—–-]?\s*/i, '').trim()
      if (!t || NON_LANGUAGE_RE.test(t)) continue

      // Right-aligned fluency (2026-08-16): our templates render the language
      // left and fluency right — ONE extracted line, TWO text runs with a
      // huge gap. "English Native" used to import with empty fluency.
      if (l.items && l.items.length === 2 && l.items[1].x - (l.items[0].x + l.items[0].width) >= 24) {
        const langStr = l.items[0].str.replace(/^(languages?(\s*known|\s*proficiency)?|known\s*languages?|language\s*skills)\s*[:•·—–-]?\s*/i, '').trim()
        const fluStr = l.items[1].str.trim()
        if (langStr && !NON_LANGUAGE_RE.test(langStr) && !NON_LANGUAGE_RE.test(fluStr) && langStr.length <= 35) {
          out.push({ id: uid(), language: langStr, fluency: fluStr })
          continue
        }
      }
      rest.push(t)
    }

    for (const t of rest) {
      // Split tokens by commas, semicolons, vertical bars, or bullet dots
      const parts = t.split(/[,;|•·]/).map((s) => s.trim()).filter(Boolean)
      for (const part of parts) {
        if (NON_LANGUAGE_RE.test(part)) continue
        // If part is a sentence (>5 words and ends in punctuation), skip it
        if (part.split(/\s+/).length > 5 && /[.!?]$/.test(part)) continue

        let language = part
        let fluency = ''

        // Match "Language : Fluency" or "Language - Fluency"
        const delimMatch = part.match(/^([^:\-–—()]+)\s*[:\-–—]\s*(.+)$/)
        if (delimMatch && delimMatch[1].trim().length <= 30 && delimMatch[2].trim().length <= 30) {
          const lead = delimMatch[1].trim()
          if (NON_LANGUAGE_RE.test(lead)) continue
          language = lead
          fluency = delimMatch[2].trim()
        } else {
          // Match "Language (Fluency)"
          const parenMatch = part.match(/^([^(]+)\s*\(([^)]+)\)$/)
          if (parenMatch) {
            language = parenMatch[1].trim()
            fluency = parenMatch[2].trim()
          }
        }

        // Clean leading/trailing punctuation
        language = language.replace(/^[:•·—–-]\s*/, '').trim()
        if (
          !language ||
          NON_LANGUAGE_RE.test(language) ||
          /^(date|place|signature)$/i.test(language) ||
          language.length > 35 ||
          !/[a-zA-Z]/.test(language)
        ) {
          continue
        }
        out.push({
          id: uid(),
          language,
          fluency,
        })
      }
    }
    return out
  }
  if (key === 'interests') {
    const kws = text
      .flatMap((t) => t.split(/[,;|•·]/))
      .map((s) => s.trim())
      .filter(Boolean)
    return kws.length ? [{ id: uid(), name: 'Interests', keywords: kws }] : []
  }
  if (key === 'certificates') {
    // Name/issuer pairing (2026-08-16, found by the multi-page round-trip
    // probe): designed resumes — ours included — render a cert as a
    // prominent name line followed by a muted issuer line, which used to
    // import as TWO certificates. A line is PRIMARY (starts a cert) when
    // it is bold or within half a px of the section's tallest line; a
    // secondary line attaches as issuer to a cert that has none yet. Two
    // signals on purpose: print/real PDFs bake weight into font names
    // (bold flag works), while native exports normalize font names (bold
    // flag is blind) but render the issuer visibly smaller — measured
    // 9.6 vs 8.8 on classic. A flat unstyled list (all same height, no
    // bold) stays one cert per line, jitter under 0.5px ignored.
    const src = lines.filter((l) => stripBullet(l.text))
    // Cluster by vertical gap first (2026-08-16, import gate): narrow aside
    // columns WRAP a cert's name across lines, which used to import one
    // cert as two or three on double/portrait/deedy. Within a structured
    // cluster, leading same-prominence lines JOIN into the name, the first
    // less prominent line (lessProminentThan vs the cluster's first line)
    // becomes the issuer, and any further line starts a new cert. A cluster
    // with no prominence structure (flat unstyled list) stays one cert per
    // line, so gap-separated plain lists never merge.
    const out: { id: string; name: string; issuer: string; date: string; url: string }[] = []
    // Year pull happens per FRAGMENT before joining: a right-aligned date
    // merges into the END of whichever wrapped line it sits beside, so the
    // joined name would otherwise carry the year mid-string.
    const pushCert = (parts: string[]) => {
      let date = ''
      const nameParts = parts.map((p) => {
        const { text, year } = pullTrailingYear(p)
        if (year && !date) date = year
        return text
      })
      out.push({ id: uid(), name: nameParts.join(' ').trim(), issuer: '', date, url: '' })
    }
    for (const cl of clusterByGap(src, lineGap)) {
      const first = cl[0]
      const structured = cl.some((l) => lessProminentThan(l, first))
      if (!structured) {
        // Equal-prominence cluster (atelier styles name and issuer
        // identically): the YEAR anchors the entry — but only in the
        // unambiguous shape where the FIRST line is dated and every
        // follower is yearless. Any other mix (all dated, middle dated,
        // none dated) is read as a flat list, one cert per line.
        const dated = cl.map((l) => pullTrailingYear(stripBullet(l.text)))
        if (cl.length > 1 && dated[0].year && dated.slice(1).every((d) => !d.year)) {
          pushCert([stripBullet(first.text)])
          for (let i = 1; i < cl.length; i++) {
            const cur = out[out.length - 1]
            if (cur && !cur.issuer) cur.issuer = dated[i].text
            else pushCert([dated[i].text])
          }
          continue
        }
        for (const l of cl) pushCert([stripBullet(l.text)])
        continue
      }
      let nameParts: string[] = []
      for (const l of cl) {
        const t = stripBullet(l.text)
        if (!lessProminentThan(l, first)) {
          nameParts.push(t)
        } else if (nameParts.length) {
          pushCert(nameParts)
          nameParts = []
          out[out.length - 1].issuer = t
        } else if (out.length && !out[out.length - 1].issuer) {
          out[out.length - 1].issuer = t
        } else {
          // a second secondary line with the issuer already taken — keep
          // the pre-cluster behavior: it becomes its own cert
          pushCert([t])
        }
      }
      if (nameParts.length) pushCert(nameParts)
    }
    return out
  }
  // awards + publications (2026-08-16): one award used to import as THREE —
  // its title, awarder, and summary lines each became an award (and
  // publications had NO parser case at all — the detected section silently
  // vanished). Prominence alone cannot fix it (live-measured on classic:
  // title h9.6, awarder h8.83, summary h9.6 — summary matches the title),
  // so both group by VERTICAL GAP first (the itemGap between entries is far
  // larger than the line spacing inside one; same `lineGap * 1.8` rule the
  // work parser's fallback uses, new cluster on page/column change since
  // gap can't be measured across), then assign roles inside each cluster:
  // first line = title (trailing year -> date), a less prominent line of
  // issuer-ish length = awarder/publisher, everything else joins the
  // summary. A cluster with NO prominence structure (flat unstyled list)
  // stays one entry per line.
  const src = lines.filter((l) => stripBullet(l.text))
  const clusters = clusterByGap(src, lineGap)
  const entries: { title: string; sub: string; date: string; summary: string }[] = []
  for (const cl of clusters) {
    const [first, ...rest] = cl
    const structured = rest.some((l) => lessProminentThan(l, first))
    if (!structured && rest.length) {
      // Same year-anchor rule as certificates (atelier's award summary is
      // even LARGER than its title, so prominence is useless there): first
      // line dated + all followers yearless = ONE entry; short plain
      // follower = awarder/publisher, sentence-like followers join the
      // summary. Any other dating mix stays one entry per line.
      const dated = cl.map((l) => pullTrailingYear(stripBullet(l.text)))
      if (dated[0].year && dated.slice(1).every((d) => !d.year)) {
        const entry = { title: dated[0].text, sub: '', date: dated[0].year, summary: '' }
        for (let i = 1; i < cl.length; i++) {
          const t = dated[i].text
          if (!entry.sub && t.length <= 60 && !/[.!?]$/.test(t)) entry.sub = t
          else entry.summary = entry.summary ? `${entry.summary} ${t}` : t
        }
        entries.push(entry)
        continue
      }
      for (const l of cl) {
        const { text: title, year } = pullTrailingYear(stripBullet(l.text))
        entries.push({ title, sub: '', date: year, summary: '' })
      }
      continue
    }
    // Title = the LEADING run of same-prominence lines (narrow columns wrap
    // titles), year pulled per fragment (a right-aligned date merges into
    // the end of whichever wrapped line it sits beside).
    let date = ''
    const titleParts: string[] = []
    let i = 0
    for (; i < cl.length && !lessProminentThan(cl[i], first); i++) {
      const { text, year } = pullTrailingYear(stripBullet(cl[i].text))
      titleParts.push(text)
      if (year && !date) date = year
    }
    const entry = { title: titleParts.join(' ').trim(), sub: '', date, summary: '' }
    for (; i < cl.length; i++) {
      const t = stripBullet(cl[i].text)
      if (!entry.sub && lessProminentThan(cl[i], first) && t.length <= 60) entry.sub = t
      else entry.summary = entry.summary ? `${entry.summary} ${t}` : t
    }
    entries.push(entry)
  }
  if (key === 'publications') {
    return entries.map((e) => ({
      id: uid(),
      name: e.title,
      publisher: e.sub,
      releaseDate: e.date,
      url: '',
      summary: e.summary,
    }))
  }
  return entries.map((e) => ({ id: uid(), title: e.title, awarder: e.sub, date: e.date, summary: e.summary }))
}

/* ------------------------------------------------------------------ assemble */

export interface ImportResult {
  content: ResumeContent
  meta: {
    pages: number
    chars: number
    sections: string[]
    headings: Record<string, string>
    lowText: boolean
    ocrPages: number[]
    ocrEngineFailed: boolean
  }
}

const BLANK = (): ResumeContent => ({
  basics: { name: '', label: '', image: '', email: '', phone: '', url: '', summary: '', location: {}, profiles: [] },
  work: [],
  volunteer: [],
  education: [],
  awards: [],
  certificates: [],
  publications: [],
  skills: [],
  languages: [],
  interests: [],
  references: [],
  projects: [],
  custom: [],
})

export function parseLayout(g: LayoutGraph): ImportResult {
  const content = BLANK()
  const customKeyMap: Record<string, string> = {}
  const sections = splitSections(g)
  const header = sections.find((s) => s.key === 'header')
  if (header) parseHeader(header.lines, content)
  recoverMissingBasics(content, g.lines, g)

  // Monogram furniture (2026-08-16): initials/pinnacle-class templates
  // repeat the person's INITIALS as real text at the top of continuation
  // pages ("AM"), which landed inside whatever section straddled the page
  // and imported as junk (volunteer position "AM"). A standalone line
  // exactly equal to the detected name's initials is page furniture.
  const initials = (content.basics.name || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase())
    .join('')

  // Secondary safety pass: split any declaration statement accidentally
  // grouped into a non-custom section (e.g. languages, skills, interests)
  const DECLARATION_START_RE =
    /\b(I(\s+[\w.]+)*\s+hereby\s+declare\b|I\s+solemnly\s+declare\b|DECLARATION\s*:?|\bhereby\s+declare\s+that\b|\btrue\s+to\s+the\s+best\s+of\s+my\s+knowledge\b)/i

  const cleanSections: Section[] = []
  for (const sec of sections) {
    if (sec.key === 'header' || sec.key.startsWith('custom:')) {
      cleanSections.push(sec)
      continue
    }
    const declIdx = sec.lines.findIndex((l) => DECLARATION_START_RE.test(l.text))
    if (declIdx !== -1) {
      const remainingLines = sec.lines.slice(0, declIdx)
      const declLines = sec.lines.slice(declIdx)
      if (remainingLines.length) {
        cleanSections.push({ ...sec, lines: remainingLines })
      }
      cleanSections.push({
        key: 'custom:Declaration',
        title: 'Declaration',
        lines: declLines,
      })
    } else {
      cleanSections.push(sec)
    }
  }

  for (const sec of cleanSections) {
    const lines = sec.lines.filter((l) => l.text.trim() && !(initials.length >= 2 && l.text.trim() === initials))
    if (!lines.length) continue
    switch (sec.key) {
      case 'summary':
        content.basics.summary = `<p>${esc(lines.map((l) => l.text).join(' '))}</p>`
        break
      case 'work':
        content.work.push(...parseWork(lines, g))
        break
      case 'education':
        content.education.push(...parseEducation(lines, g))
        break
      case 'skills':
        content.skills.push(...parseSkills(lines, sec.title))
        break
      case 'projects':
        content.projects.push(...parseProjects(lines, g))
        break
      case 'languages':
        content.languages.push(...(parseSimpleList(lines, 'languages') as ResumeContent['languages']))
        break
      case 'certificates':
        content.certificates.push(...(parseSimpleList(lines, 'certificates') as ResumeContent['certificates']))
        break
      case 'awards':
        content.awards.push(...(parseSimpleList(lines, 'awards', g.lineGap) as ResumeContent['awards']))
        break
      case 'publications':
        content.publications.push(
          ...(parseSimpleList(lines, 'publications', g.lineGap) as ResumeContent['publications'])
        )
        break
      case 'volunteer':
        content.volunteer.push(...parseVolunteer(lines, g))
        break
      case 'interests':
        content.interests.push(...(parseSimpleList(lines, 'interests') as ResumeContent['interests']))
        break
      case 'references': {
        const rtxt = lines.map((l) => stripBullet(l.text)).filter(Boolean)
        for (const t of rtxt) {
          if (/available\s+(up)?on\s+request/i.test(t)) continue // placeholder, not a referee
          content.references.push({ id: uid(), name: t.slice(0, 80), reference: '' })
        }
        break
      }
      default:
        if (sec.key.startsWith('custom:')) {
          const bullets = lines.filter((l) => isBullet(l.text)).map((l) => esc(stripBullet(l.text)))
          const plainLines = lines.map((l) => stripBullet(l.text).trim()).filter(Boolean)
          const summaryText = bullets.length ? '' : esc(plainLines.join('\n'))
          const customId = uid()
          content.custom.push({
            id: customId,
            name: sec.title || sec.key.slice('custom:'.length) || 'Section',
            items: [
              {
                id: uid(),
                name: '',
                subtitle: '',
                date: '',
                location: '',
                url: '',
                summary: summaryText,
                highlights: bullets,
              },
            ],
          })
          // Map heading key so metadata layout headings gets custom-<id>
          customKeyMap[sec.key] = `custom-${customId}`
        }
    }
  }

  const headings: Record<string, string> = {}
  for (const sec of cleanSections) {
    if (sec.key && sec.key !== 'header' && sec.title && sec.title.trim()) {
      const headingKey = sec.key.startsWith('custom:') ? customKeyMap[sec.key] : sec.key
      if (headingKey) {
        headings[headingKey] = sec.title.trim()
      }
    }
  }

  return {
    content,
    meta: {
      pages: g.pageCount,
      chars: g.charCount,
      sections: cleanSections.map((s) => s.key).filter((k) => k !== 'header'),
      headings,
      // After OCR has had its turn, still-thin text means a genuinely unreadable PDF.
      lowText: g.charCount < 80 * g.pageCount,
      ocrPages: g.ocrPages,
      ocrEngineFailed: g.ocrEngineFailed,
    },
  }
}
