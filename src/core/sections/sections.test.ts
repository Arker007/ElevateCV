import { describe, it, expect } from 'vitest'
import { getSectionDefinition, ALL_SECTION_DEFINITIONS, CATEGORIZED_SECTIONS } from './registry'
import { newItem, pushNewItem, removeItem, sectionHasContent } from './index'
import type { ResumeContent } from '@/core/types/document'

describe('Schema-driven Section Architecture', () => {
  it('registers all standard section definitions', () => {
    expect(ALL_SECTION_DEFINITIONS.work).toBeDefined()
    expect(ALL_SECTION_DEFINITIONS.education).toBeDefined()
    expect(ALL_SECTION_DEFINITIONS.courses).toBeDefined()
    expect(ALL_SECTION_DEFINITIONS.training).toBeDefined()
    expect(ALL_SECTION_DEFINITIONS.memberships).toBeDefined()
    expect(ALL_SECTION_DEFINITIONS.patents).toBeDefined()
    expect(ALL_SECTION_DEFINITIONS.conferences).toBeDefined()
    expect(ALL_SECTION_DEFINITIONS.speaking).toBeDefined()
    expect(ALL_SECTION_DEFINITIONS.teaching).toBeDefined()
    expect(ALL_SECTION_DEFINITIONS.research).toBeDefined()
  })

  it('generates a blank default entry with id for any section', () => {
    const workItem = newItem('work')
    expect(workItem.id).toBeDefined()
    expect(workItem.position).toBe('')

    const courseItem = newItem('courses')
    expect(courseItem.id).toBeDefined()
    expect(courseItem.name).toBe('')
  })

  it('returns custom section definition for custom key', () => {
    const customDef = getSectionDefinition('custom-123')
    expect(customDef.type).toBe('custom')
  })

  it('pushes and removes items from content', () => {
    const mockContent: ResumeContent = {
      basics: {},
      work: [],
      education: [],
      volunteer: [],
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
      custom: [],
    }

    pushNewItem(mockContent, 'courses')
    expect(mockContent.courses.length).toBe(1)
    expect(mockContent.courses[0].id).toBeDefined()

    const id = mockContent.courses[0].id!
    removeItem(mockContent, 'courses', id)
    expect(mockContent.courses.length).toBe(0)
  })

  it('correctly assesses content presence in sectionHasContent', () => {
    const mockContent: ResumeContent = {
      basics: {},
      work: [],
      education: [],
      volunteer: [],
      awards: [],
      certificates: [],
      publications: [],
      skills: [],
      languages: [],
      interests: [],
      references: [],
      projects: [],
      courses: [{ name: 'Deep Learning Specialization' }],
      training: [],
      memberships: [],
      patents: [],
      conferences: [],
      speaking: [],
      teaching: [],
      research: [],
      custom: [],
    }

    expect(sectionHasContent('courses', mockContent)).toBe(true)
    expect(sectionHasContent('patents', mockContent)).toBe(false)
  })

  it('groups sections logically into categories', () => {
    expect(CATEGORIZED_SECTIONS.length).toBeGreaterThan(0)
    const coreCategory = CATEGORIZED_SECTIONS.find((c) => c.category === 'Core')
    expect(coreCategory).toBeDefined()
  })
})
