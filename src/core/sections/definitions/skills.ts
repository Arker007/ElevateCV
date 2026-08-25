import { uid } from '@/shared/utils'
import type { SectionDefinition } from '../types'

export const skillsDefinition: SectionDefinition = {
  id: 'skills',
  type: 'standard',
  label: 'Technical Skills',
  singularLabel: 'skill group',
  icon: 'Wrench',
  description: 'Group skills by category (e.g., Languages, Frontend, Cloud) with optional ratings.',
  category: 'Skills',
  supportsMultipleEntries: true,
  supportsRichText: false,
  supportsDates: false,
  supportsReordering: true,
  supportsVisibility: true,
  defaultEntry: () => ({
    id: uid(),
    name: '',
    keywords: [],
    level: '',
    rating: undefined,
  }),
  itemTitle: (it) => String(it.name || (Array.isArray(it.keywords) && it.keywords.length ? it.keywords.join(', ') : 'New skill group')),
  itemSubtitle: (it) => (Array.isArray(it.keywords) && it.keywords.length ? it.keywords.join(', ') : String(it.level || '')),
  fields: [
    {
      name: 'name',
      label: 'Category Name',
      type: 'text',
      placeholder: 'e.g. Programming Languages, Frontend, DevOps, Tools',
      required: true,
      gridSpan: 2,
    },
    {
      name: 'keywords',
      label: 'Skills in this Category',
      type: 'tags',
      placeholder: 'Type a skill and press Enter or comma (e.g. Python, React, Docker)…',
      required: true,
      gridSpan: 2,
    },
    {
      name: 'level',
      label: 'Proficiency Level / Subtitle (optional)',
      type: 'text',
      placeholder: 'e.g. Expert, Advanced, 5+ years',
      gridSpan: 1,
    },
    {
      name: 'rating',
      label: 'Proficiency Meter (0–5, optional)',
      type: 'rating',
      gridSpan: 1,
    },
  ],
}
