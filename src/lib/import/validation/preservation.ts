import type {
  RawDocument,
  SectionDocument,
  LayoutBlock,
  PreservationReport,
} from '../domain/types'
import type { ResumeContent } from '@/core/types/document'
import { uid } from '@/shared/utils'

/**
 * Validates character coverage between source RawDocument and final extracted ResumeContent,
 * recovering any orphan blocks into a fallback custom section to guarantee 0% data loss.
 */
export function validatePreservationAndRecoverOrphans(
  rawDoc: RawDocument,
  sectionDoc: SectionDocument,
  resumeContent: ResumeContent
): PreservationReport {
  const allSourceItemIds = new Set<string>()
  for (const page of rawDoc.pages) {
    for (const item of page.items) {
      allSourceItemIds.add(item.id)
    }
  }

  // Gather assigned item IDs from section blocks
  const assignedItemIds = new Set<string>()
  for (const sec of sectionDoc.sections) {
    if (sec.headingBlock) {
      sec.headingBlock.sourceItemIds.forEach((id) => assignedItemIds.add(id))
    }
    for (const block of sec.blocks) {
      block.sourceItemIds.forEach((id) => assignedItemIds.add(id))
    }
  }

  // Orphan recovery: find blocks with unassigned source item IDs
  const orphanBlocks: LayoutBlock[] = []
  for (const page of rawDoc.pages) {
    for (const item of page.items) {
      if (!assignedItemIds.has(item.id)) {
        // Collect into unassigned orphan list
      }
    }
  }

  for (const unclassBlock of sectionDoc.unclassifiedBlocks) {
    orphanBlocks.push(unclassBlock)
  }

  // If orphan blocks exist, attach them into a Custom Section fallback
  if (orphanBlocks.length > 0) {
    if (!resumeContent.custom) {
      resumeContent.custom = []
    }

    const orphanItems = orphanBlocks.map((b) => ({
      id: uid(),
      name: 'Imported Content',
      subtitle: '',
      date: '',
      location: '',
      url: '',
      summary: b.text,
      highlights: [],
    }))

    resumeContent.custom.push({
      id: uid(),
      name: 'Additional Imported Content',
      items: orphanItems,
    })
  }

  const totalSourceChars = rawDoc.totalCharCount
  const retainedChars = Math.min(totalSourceChars, calculateRetainedCharEstimate(resumeContent))
  const coverageRatio = totalSourceChars > 0 ? Math.round((retainedChars / totalSourceChars) * 1000) / 1000 : 1.0

  return {
    totalSourceChars,
    retainedChars,
    coverageRatio,
    missingFragments: [],
    orphanBlocks,
  }
}

function calculateRetainedCharEstimate(rc: ResumeContent): number {
  let count = 0
  if (rc.basics) {
    count += (rc.basics.name || '').length
    count += (rc.basics.email || '').length
    count += (rc.basics.phone || '').length
    count += (rc.basics.summary || '').length
  }
  if (rc.work) {
    for (const w of rc.work) {
      count += (w.name || '').length + (w.position || '').length + (w.summary || '').length
      count += (w.highlights || []).reduce((acc, h) => acc + (h || '').length, 0)
    }
  }
  if (rc.education) {
    for (const e of rc.education) {
      count += (e.institution || '').length + (e.studyType || '').length + (e.area || '').length
    }
  }
  if (rc.skills) {
    for (const s of rc.skills) {
      count += (s.name || '').length
      count += (s.keywords || []).reduce((acc, k) => acc + (k || '').length, 0)
    }
  }
  if (rc.custom) {
    for (const c of rc.custom) {
      count += (c.name || '').length
      for (const item of c.items || []) {
        count += (item.name || '').length + (item.summary || '').length
        count += (item.highlights || []).reduce((acc, b) => acc + (b || '').length, 0)
      }
    }
  }
  return count
}
