import { describe, it, expect } from 'vitest'
import {
  buildShareLink,
  decodeShare,
  isEncryptedPayload,
  passphraseStrength,
  generatePassphrase,
  hasImages,
  stripImages
} from './share'
import { ResumeDocumentSchema, type ResumeDocument } from '@/core/types/document'

// Complete, valid mock ResumeDocument structure
const mockResume: ResumeDocument = {
  id: 'test-compat-id-1234',
  title: 'Compatibility Test Resume',
  createdAt: 1724410000000,
  updatedAt: 1724410000000,
  jobDescription: '',
  content: {
    basics: {
      name: 'John Compat',
      email: 'john.compat@example.com',
      image: ''
    },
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
    courses: [],
    training: [],
    memberships: [],
    patents: [],
    conferences: [],
    speaking: [],
    teaching: [],
    research: [],
    custom: []
  },
  metadata: {
    template: 'modern',
    page: {
      format: 'A4',
      margin: 13,
      autoFit: true,
      breaks: []
    },
    theme: {
      primary: '#2563eb',
      text: '#1a1a1a',
      muted: '#5b6472',
      background: '#ffffff',
      sidebar: '#0f172a',
      sidebarText: '#e2e8f0'
    },
    typography: {
      fontFamily: 'Inter',
      headingFamily: '',
      nameFamily: '',
      fontSize: 9.6,
      lineHeight: 1.28,
      letterSpacing: 0,
      headingScale: 1.5,
      uppercaseHeadings: true,
      bulletStyle: 'disc',
      proficiency: 'dots'
    },
    layout: {
      columns: 'ONE_COLUMN',
      headerPosition: 'TOP',
      leftWidthPercent: 50,
      rightWidthPercent: 50,
      mixBlocks: [],
      pageBreaks: [],
      sidebar: 'left',
      sidebarWidth: 0.5,
      main: [],
      aside: [],
      hidden: [],
      contactOrder: []
    }
  }
}

// Pre-generated fixture payload representing the old encrypted link structure for the same mockResume above
// and encrypted using the passphrase: 'super-secret-passphrase'
const LEGACY_FIXTURE_PAYLOAD =
  'eQ1ZBMQG9oi5LsLK3LxOqJxET8TXkAw8lkvWn-eugarBaxvr-zMhAgiwX7o96bDX074c4aA56r3RTtLIrZFTfWsP1fblv5qbkuyp55yBT3pylO2WYBSEQ2n_JZxhenrnw2gaQHmHfms5Zrvn9pYNA8MOLzus3BTgXSSdVZErI77b9RlG5Xf34coeF_BtNcixT7pt5b_76qU1ZI0xBpSmzf6iNWHBZkAy5uD295i1oumNqBCmIYy0M51pWeKiS3hrRE1Vh1CIH__U6q6UaKJpf8E_ovqPH7kh3DUvcHZnpF_YuxUJyV2nHGnfCcbjfPY_IfDD1Pc5Zi7g6lTvx4WGPnhcO_B5T8GBHtnYJ8QMYSCfuVq2WZn7rTe7PUPA1sYsCgTYxigSIH4X1nIflx81-RNyMGaFFLn_CCQd1l4GwRGAcUbJwKdC4TIu6oa2yJnTKXmTKxmVBKuW3jhGtTLgBGtzR31Nd60ToU5Re9JICFtro6zSvYcjOdJnnKgvyUAEj4O7DnM9_5v9gKyOaTGWqPs8BFZn00ndP3so-1Tu3mXrsPBeYXKuLxWVGPoQ31xHH8VselYXyr_sMqjRJ2W_irODKhhsSyDXkJ6842QGnV0i46CVpbStFpuADEocHpS1Kp6Ym5cq8qWQ3Ih0FPy383qfWHRVcIJax5Sh8G7X8rdmpP8DgxXM37Rh7au1deOm5gTfl8xB7yVrDX5WBcaLd6ARtCfjZ-8ZbnVm6XnHlUGUDykFCrA4DRRpQzkVCSUpt3alC-oDKDdYbqtc3XRmqJh2_HvCz3F_Zrg_zrXJDR-6SCmckYu3drwXsqHomT3hyQmpS8U-J_W-FtQJKq3OoxZgBPTDUgnfSxTe2aHQo-QUApextmUkLt_EiRg5FX28iQKQ'

describe('R1 Sharing & Crypto Compatibility', () => {
  it('correctly detects if a payload is encrypted', () => {
    expect(isEncryptedPayload(LEGACY_FIXTURE_PAYLOAD)).toBe(true)
    expect(isEncryptedPayload('eABC123')).toBe(true)
    expect(isEncryptedPayload('cABC123')).toBe(false)
  })

  it('successfully decrypts a legacy compatibility fixture', async () => {
    const doc = await decodeShare(LEGACY_FIXTURE_PAYLOAD, 'super-secret-passphrase')

    // Ensure the decrypted document is a valid resume according to Schema
    const parseResult = ResumeDocumentSchema.safeParse(doc)
    expect(parseResult.success).toBe(true)

    // Verify fields match exactly
    expect(doc.id).toBe(mockResume.id)
    expect(doc.title).toBe(mockResume.title)
    expect(doc.content.basics.name).toBe(mockResume.content.basics.name)
    expect(doc.content.basics.email).toBe(mockResume.content.basics.email)
  })

  it('performs flawless current encryption/decryption round trips', async () => {
    const passphrase = 'test-round-trip-pass'
    const linkObj = await buildShareLink(mockResume, 'https://test-origin.com', passphrase)

    expect(linkObj.encrypted).toBe(true)
    expect(linkObj.url.startsWith('https://test-origin.com/r#e')).toBe(true)

    const payload = linkObj.url.split('#')[1]
    const decryptedDoc = await decodeShare(payload, passphrase)

    // Verify round-tripped content matches the original
    expect(decryptedDoc.id).toBe(mockResume.id)
    expect(decryptedDoc.title).toBe(mockResume.title)
    expect(decryptedDoc.content.basics.name).toBe(mockResume.content.basics.name)

    // Schema validation assertion
    const parseResult = ResumeDocumentSchema.safeParse(decryptedDoc)
    expect(parseResult.success).toBe(true)
  })

  it('rejects invalid/wrong passphrases with a friendly error', async () => {
    await expect(decodeShare(LEGACY_FIXTURE_PAYLOAD, 'wrong-passphrase')).rejects.toThrow(
      'Wrong passphrase, or the link is corrupted.'
    )
  })

  it('rejects corrupt payloads with clear errors', async () => {
    // 1. Mutated bytes inside the Base64 ciphertext
    const corruptedPayload = LEGACY_FIXTURE_PAYLOAD.slice(0, -10) + 'AAAAAAAAAA'
    await expect(decodeShare(corruptedPayload, 'super-secret-passphrase')).rejects.toThrow()

    // 2. Invalid Magic payload header
    const badMagicPayload = 'eA1ZBMXG9oi5LsLK3LxOqJxET8TXkAw8lkvWn-eugarB' // modified starting bytes
    await expect(decodeShare(badMagicPayload, 'super-secret-passphrase')).rejects.toThrow(
      'This is not a ElevateCV secure link.'
    )
  })

  it('properly detects and strips embedded images for URL payload safety', () => {
    const resumeWithImages: ResumeDocument = {
      ...mockResume,
      content: {
        ...mockResume.content,
        basics: {
          ...mockResume.content.basics,
          image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA'
        }
      }
    }

    expect(hasImages(resumeWithImages)).toBe(true)
    expect(hasImages(mockResume)).toBe(false)

    const stripped = stripImages(resumeWithImages)
    expect(hasImages(stripped)).toBe(false)
    expect(stripped.content.basics.image).toBe('')
  })

  it('generates passphrases of consistent format and length', () => {
    const pass = generatePassphrase()
    // Should match xxxx-xxxx-xxxx format
    expect(pass).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/)
  })

  it('evaluates passphrase strength accurately', () => {
    expect(passphraseStrength('').score).toBe(0)
    expect(passphraseStrength('abc').score).toBe(1) // Too short
    expect(passphraseStrength('abcdefgh').score).toBeLessThanOrEqual(2)
    expect(passphraseStrength('Ab1@cdE2fg3#hI4').score).toBeGreaterThanOrEqual(3)
  })
})
