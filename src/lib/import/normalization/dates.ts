export interface DateRangeResult {
  raw: string
  start: string | null // ISO YYYY-MM or YYYY
  end: string | null
  isCurrent: boolean
}

const MONTH_MAP: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
}

export function parseDateRange(text: string): DateRangeResult | null {
  if (!text) return null

  const isCurrent = /present|current|till date|now|ongoing/i.test(text)

  // Match dates e.g. "May 2024", "05/2024", "2024", "Jan'24"
  const datePattern = /(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*)?(?:(\d{1,2})[/.\-])?((?:19|20)\d{2}|\b\d{2}\b)/gi
  const matches = [...text.matchAll(datePattern)].filter((m) => {
    const rawMatch = m[0].trim()
    // Avoid false positives on small standalone numbers
    if (/^\d{1,2}$/.test(rawMatch)) return false
    return true
  })

  if (matches.length === 0) return null

  const parseSingleMatch = (m: RegExpMatchArray): string | null => {
    const monthStr = m[1]?.toLowerCase()
    const mmStr = m[2]
    let yearStr = m[3]

    if (yearStr && yearStr.length === 2) {
      yearStr = parseInt(yearStr, 10) > 50 ? `19${yearStr}` : `20${yearStr}`
    }

    if (!yearStr || !/^(?:19|20)\d{2}$/.test(yearStr)) return null

    let month = '01'
    if (monthStr && MONTH_MAP[monthStr]) {
      month = MONTH_MAP[monthStr]
      return `${yearStr}-${month}`
    } else if (mmStr) {
      const parsedMonth = parseInt(mmStr, 10)
      if (parsedMonth >= 1 && parsedMonth <= 12) {
        month = String(parsedMonth).padStart(2, '0')
        return `${yearStr}-${month}`
      }
    }

    return yearStr
  }

  const start = parseSingleMatch(matches[0])
  let end: string | null = null

  if (isCurrent) {
    end = null
  } else if (matches.length > 1) {
    end = parseSingleMatch(matches[1])
  }

  if (!start && !end) return null

  return {
    raw: text.trim(),
    start,
    end,
    isCurrent,
  }
}
