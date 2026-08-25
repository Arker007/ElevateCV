import { DetectedSection } from '../sections/sectionDetector'

export interface ExtractedSkills {
  technical: string[]
  instruments: string[]
  languages: string[]
  tools: string[]
}

/**
 * Tokenizes a skill list string respecting nested parentheses, brackets, and colons.
 * E.g.: "Python (NumPy, Pandas, Scikit-Learn), React, PostgreSQL"
 * -> ["Python (NumPy, Pandas, Scikit-Learn)", "React", "PostgreSQL"]
 */
export function tokenizeSkillString(input: string): string[] {
  if (!input) return []

  const tokens: string[] = []
  let currentToken = ''
  let depth = 0

  for (let i = 0; i < input.length; i++) {
    const char = input[i]

    if (char === '(' || char === '[' || char === '{') {
      depth++
      currentToken += char
    } else if (char === ')' || char === ']' || char === '}') {
      depth = Math.max(0, depth - 1)
      currentToken += char
    } else if ((char === ',' || char === ';' || char === '•' || char === '|' || char === '\n' || char === '/') && depth === 0) {
      const trimmed = currentToken.replace(/^[•\-*►▸▪\s]+|[|,·•\-\s]+$/g, '').trim()
      if (trimmed.length > 0 && trimmed.length < 70) {
        tokens.push(trimmed)
      }
      currentToken = ''
    } else {
      currentToken += char
    }
  }

  const lastTrimmed = currentToken.replace(/^[•\-*►▸▪\s]+|[|,·•\-\s]+$/g, '').trim()
  if (lastTrimmed.length > 0 && lastTrimmed.length < 70) {
    tokens.push(lastTrimmed)
  }

  return tokens
}

export function extractSkills(sections: DetectedSection[]): ExtractedSkills {
  const technical: string[] = []
  const instruments: string[] = []
  const languages: string[] = []
  const tools: string[] = []

  for (const sec of sections) {
    const key = sec.key.toLowerCase()

    for (const block of sec.contentBlocks) {
      for (const line of block.lines) {
        const text = line.text.trim()
        if (!text) continue

        let lineContent = text
        let isInstrumentLine =
          key.includes('instrument') ||
          /instrumentation|instruments?|techniques?|wet lab|assays?|spectroscopy|chromatography/i.test(text)
        let isLangLine = key.includes('language') || /languages?|spoken languages?/i.test(text)
        let isToolLine = key.includes('tool') || /tools?|platforms?|software|ide|frameworks?/i.test(text)

        // If prefix like "Hands-on Skills: ..." or "Languages: ..." or "Key Instrumentation: ..."
        if (text.includes(':')) {
          const [prefix, rest] = text.split(/:(.+)/)
          const pLower = prefix.toLowerCase()

          if (/hands-on|instruments?|techniques?|wet lab|chromatography|spectroscopy|analytical/i.test(pLower)) {
            isInstrumentLine = true
            isLangLine = false
            isToolLine = false
          } else if (/languages?|spoken/i.test(pLower)) {
            isLangLine = true
            isInstrumentLine = false
            isToolLine = false
          } else if (/tools?|frameworks?|libraries|platforms?|databases?|software/i.test(pLower)) {
            isToolLine = true
            isInstrumentLine = false
            isLangLine = false
          }
          lineContent = rest || text
        }

        const tokens = tokenizeSkillString(lineContent)

        for (const tok of tokens) {
          // Filter out header fragments or overly generic bullet tags
          if (/^(skills|key skills|technologies|proficiencies|languages|tools|instrumentation|competencies)$/i.test(tok)) {
            continue
          }

          if (isInstrumentLine) {
            instruments.push(tok)
          } else if (isLangLine) {
            languages.push(tok)
          } else if (isToolLine) {
            tools.push(tok)
          } else {
            technical.push(tok)
          }
        }
      }
    }
  }

  return {
    technical: [...new Set(technical)],
    instruments: [...new Set(instruments)],
    languages: [...new Set(languages)],
    tools: [...new Set(tools)],
  }
}
