import express from 'express'
import path from 'path'
import { createServer as createViteServer } from 'vite'
import { GoogleGenAI } from '@google/genai'

function normalizeSkillsContent(content: any) {
  if (!content) return

  if (!Array.isArray(content.skills)) {
    content.skills = []
  }

  // 1. Move custom sections that are actually Instrumental Skills into content.skills
  if (Array.isArray(content.custom)) {
    const remainingCustom = []
    for (const c of content.custom) {
      if (
        c.name &&
        /^(instrumental\s*skills?|instruments?(\s*handled|\s*used)?|analytical\s*instruments?|instrumentation|lab(oratory)?\s*instruments?)$/i.test(
          c.name.trim(),
        )
      ) {
        const keywords: string[] = []
        if (Array.isArray(c.items)) {
          for (const item of c.items) {
            if (item.name) keywords.push(item.name)
            if (item.summary) {
              const cleaned = item.summary.replace(/<[^>]*>/g, '')
              const parts = cleaned.split(/[,;|•·]/).map((s: string) => s.trim()).filter(Boolean)
              keywords.push(...parts)
            }
            if (Array.isArray(item.highlights)) {
              for (const hl of item.highlights) {
                const cleaned = hl.replace(/<[^>]*>/g, '')
                const parts = cleaned.split(/[,;|•·]/).map((s: string) => s.trim()).filter(Boolean)
                keywords.push(...parts)
              }
            }
          }
        }
        const cleanKws = Array.from(new Set(keywords)).filter((k) => k && k.length <= 60)
        if (cleanKws.length > 0) {
          content.skills.push({
            name: c.name.trim(),
            keywords: cleanKws,
          })
        }
      } else {
        remainingCustom.push(c)
      }
    }
    content.custom = remainingCustom
  }

  // 2. Split skill groups where headers like "Instrumental Skills" were flattened into keywords or combined
  const isHeadingTerm = (term: string) => {
    const t = term.trim()
    return /^(instrumental\s*skills?|instruments?(\s*handled|\s*used)?|analytical\s*instruments?|instrumentation|laboratory\s*instruments?|technical\s*skills?|core\s*competencies|software\s*(&|and)\s*tools|languages|quality\s*(&|and)\s*compliance|laboratory\s*analysis|sample\s*management|instruments?(\s*\[.*\])?)$/i.test(
      t,
    )
  }

  const refinedSkills: Array<{ name: string; keywords: string[] }> = []

  for (const group of content.skills) {
    if (!group || !Array.isArray(group.keywords) || group.keywords.length === 0) {
      if (group) refinedSkills.push(group)
      continue
    }

    let currentName = group.name || 'Technical Skills'
    let currentKeywords: string[] = []

    for (const kw of group.keywords) {
      if (typeof kw !== 'string') continue
      const trimmed = kw.trim()
      if (!trimmed) continue

      // Check for inline colon e.g. "Instrumental Skills: HPLC, UV-Vis, GC"
      const colonMatch = trimmed.match(/^([A-Za-z][A-Za-z0-9 /&+#.-]{2,35}):\s*(.+)$/)
      if (colonMatch) {
        if (currentKeywords.length > 0) {
          refinedSkills.push({ name: currentName, keywords: currentKeywords })
          currentKeywords = []
        }
        currentName = colonMatch[1].trim()
        const subKws = colonMatch[2]
          .split(/[,;|•·]/)
          .map((s) => s.trim())
          .filter(Boolean)
        currentKeywords.push(...subKws)
        continue
      }

      // Check if keyword itself is a heading e.g. "Instrumental Skills"
      if (isHeadingTerm(trimmed)) {
        if (currentKeywords.length > 0) {
          refinedSkills.push({ name: currentName, keywords: currentKeywords })
          currentKeywords = []
        }
        currentName = trimmed
        continue
      }

      currentKeywords.push(trimmed)
    }

    if (currentKeywords.length > 0) {
      refinedSkills.push({ name: currentName, keywords: currentKeywords })
    }
  }

  content.skills = refinedSkills
}

async function startServer() {
  const app = express()
  const PORT = 3000

  app.use(express.json({ limit: '20mb' }))

  // API health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  // AI-powered Resume Parsing using Gemini
  app.post('/api/parse-resume-ai', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return res.status(400).json({
        success: false,
        error: 'GEMINI_API_KEY environment variable is missing on the server.',
      })
    }

    const { pdfText, fileBase64, mimeType } = req.body || {}
    if (!pdfText && !fileBase64) {
      return res.status(400).json({
        success: false,
        error: 'Neither pdfText nor fileBase64 was provided.',
      })
    }

    try {
      const ai = new GoogleGenAI({ apiKey })

      const promptText = `You are an expert ATS & Resume Parser. Parse the provided resume into a structured JSON object adhering strictly to the schema below.

CRITICAL SECTION & MAPPING RULES:
1. BASICS:
   - Extract name, label (headline/tagline), email, phone, url, summary, location (city, region, countryCode, address), and profiles (LinkedIn, GitHub, etc.).
   - Header & contact details belong ONLY to "basics". NEVER place contact info, emails, phone numbers, or social links into content sections, certificates, or custom sections.

2. EDUCATION vs PROJECTS:
   - "education" is STRICTLY for academic degrees, diplomas, schools, colleges, and secondary education (e.g., Master of Science (M.Sc.) in Industrial Chemistry, Bachelor of Science (B.Sc.) in Applied Chemistry, Higher Secondary Certificate 12th Grade, CGPA / GPA / percentage).
   - "projects" is for academic projects, dissertation projects, thesis projects, capstones, or software/engineering projects (e.g., "Synthesis, Characterization, and Application of Loperamide Co-crystals - M.Sc. Dissertation Project"). NEVER put dissertation or academic projects inside "education".

3. TECHNICAL SKILLS vs INSTRUMENTAL SKILLS:
   - STRICT REQUIREMENT: NEVER COMBINE "Instrumental Skills", "Instruments", "Analytical Instruments", "Instrumentation", OR "Instruments Handled" INTO "Technical Skills".
   - You MUST create SEPARATE, INDIVIDUAL OBJECTS in the "skills" array for EVERY distinct category heading on the resume.
   - Example "skills" array output:
     [
       {
         "name": "Technical Skills",
         "keywords": ["Wet Chemical Analysis", "Titration", "Good Laboratory Practices (GLP)", "Good Manufacturing Practices (GMP)", "Standard Operating Procedures (SOP) Adherence", "Sample Preparation"]
       },
       {
         "name": "Instrumental Skills",
         "keywords": ["UV-Visible Spectrophotometer", "FT-IR Spectroscopy", "Digital pH Meter", "Conductivity Meter", "Analytical Weighing Balance", "HPLC", "Gas Chromatography (GC)", "PXRD", "DSC"]
       }
     ]
   - NEVER embed category titles (e.g. "Instrumental Skills") as keyword items inside the "keywords" array of another skill object.
   - Keep "Instrumental Skills" as its own separate object with "name": "Instrumental Skills" (or "Instruments Handled" / "Analytical Instruments").

4. WORK / EXPERIENCE:
   - Include company name ("name"), job title ("position"), location, dates ("startDate", "endDate"), summary, and bullet points ("highlights").

5. CERTIFICATIONS & WORKSHOPS:
   - Put certifications, workshops, and trainings into "certificates" (e.g. name: "Basics in Industrial Chemistry", issuer: "NPTEL").

6. DECLARATION:
   - Put declaration statements in the "custom" array under a section with id "custom-declaration" and name "Declaration".

7. LANGUAGES:
   - Extract languages into "languages": [{ "language": "English" }, { "language": "Hindi" }, { "language": "Gujarati" }].

8. MULTI-COLUMN LAYOUT & READING ORDER:
   - Maintain column boundaries; do NOT bleed text between left and right columns or across pages.

OUTPUT SCHEMA:
Return ONLY a valid JSON object with keys "content" and "headings".
"content": {
  "basics": { "name": string, "label": string, "email": string, "phone": string, "url": string, "summary": string, "location": { "city": string, "region": string, "countryCode": string }, "profiles": [{ "network": string, "username": string, "url": string }] },
  "work": [{ "name": string, "position": string, "location": string, "startDate": string, "endDate": string, "summary": string, "highlights": [string] }],
  "education": [{ "institution": string, "area": string, "studyType": string, "location": string, "startDate": string, "endDate": string, "score": string, "summary": string, "courses": [string] }],
  "skills": [{ "name": string, "keywords": [string] }],
  "projects": [{ "name": string, "description": string, "url": string, "startDate": string, "endDate": string, "highlights": [string], "keywords": [string] }],
  "certificates": [{ "name": string, "issuer": string, "date": string, "url": string }],
  "awards": [{ "title": string, "awarder": string, "date": string, "summary": string }],
  "publications": [{ "name": string, "publisher": string, "releaseDate": string, "url": string, "summary": string }],
  "volunteer": [{ "organization": string, "position": string, "startDate": string, "endDate": string, "summary": string, "highlights": [string] }],
  "languages": [{ "language": string, "fluency": string }],
  "interests": [{ "name": string, "keywords": [string] }],
  "references": [{ "name": string, "reference": string }],
  "custom": [{ "id": string, "name": string, "items": [{ "name": string, "subtitle": string, "date": string, "location": string, "url": string, "summary": string, "highlights": [string] }] }]
}
"headings": object mapping section keys to their exact heading text from the document.`

      const contents: any[] = []
      if (fileBase64) {
        contents.push({
          inlineData: {
            data: fileBase64,
            mimeType: mimeType || 'application/pdf',
          },
        })
      }
      if (pdfText) {
        contents.push({
          text: `PDF TEXT CONTENT:\n${pdfText}`,
        })
      }
      contents.push({ text: promptText })

      const modelsToTry = ['gemini-3.7-flash', 'gemini-flash-latest', 'gemini-2.5-flash']
      let response: any = null
      let lastError: any = null

      for (const model of modelsToTry) {
        let attempts = 0
        const maxAttempts = 3
        while (attempts < maxAttempts) {
          try {
            attempts++
            response = await ai.models.generateContent({
              model,
              contents,
              config: {
                responseMimeType: 'application/json',
                temperature: 0.1,
              },
            })
            if (response && response.text) {
              break
            }
          } catch (err: any) {
            lastError = err
            const isRateLimit =
              err?.status === 429 ||
              err?.message?.includes('429') ||
              err?.message?.toLowerCase().includes('quota') ||
              err?.message?.toLowerCase().includes('rate limit') ||
              err?.message?.toLowerCase().includes('resource_exhausted')

            if (isRateLimit && attempts < maxAttempts) {
              // Exponential backoff for rate limits
              const delay = attempts * 1000
              await new Promise((resolve) => setTimeout(resolve, delay))
              continue
            }
            // If another error or attempts exhausted, try next fallback model
            break
          }
        }

        if (response && response.text) {
          break
        }
      }

      if (!response || !response.text) {
        throw lastError || new Error('Failed to generate resume parse response from AI models.')
      }

      const responseText = response.text || ''
      const cleanedJson = responseText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()

      const parsed = JSON.parse(cleanedJson)

      // Post-process skills content to strictly split Instrumental Skills if merged
      if (parsed?.content) {
        normalizeSkillsContent(parsed.content)
      }

      return res.json({
        success: true,
        data: parsed,
      })
    } catch (e: any) {
      console.error('Error in AI parse route:', e)
      return res.status(500).json({
        success: false,
        error: e.message || 'Failed to parse resume with AI.',
      })
    }
  })

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    })
    app.use(vite.middlewares)
  } else {
    const distPath = path.join(process.cwd(), 'dist')
    app.use(express.static(distPath))
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'))
    })
  }

  app.listen(PORT, '127.0.0.1', () => {
    console.log(`Server running on port ${PORT}`)
    console.log(`- Local:   http://localhost:${PORT}`)
    console.log(`- Bound to: 127.0.0.1:${PORT} (local only)`)
  })
}

startServer()

