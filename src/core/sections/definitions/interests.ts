import { uid } from '@/shared/utils'
import type { SectionDefinition } from '../types'

export const interestsDefinition: SectionDefinition = {
  id: 'interests',
  type: 'standard',
  label: 'Interests',
  singularLabel: 'interest',
  icon: 'Sparkles',
  description: 'Add personal interests and hobbies that highlight cultural fit.',
  category: 'Additional',
  supportsMultipleEntries: true,
  supportsRichText: false,
  supportsDates: false,
  supportsReordering: true,
  supportsVisibility: true,
  defaultEntry: () => ({
    id: uid(),
    name: '',
    keywords: [],
  }),
  itemTitle: (it) => String(it.name || (Array.isArray(it.keywords) && it.keywords.length ? it.keywords.join(', ') : 'New interest')),
  itemSubtitle: (it) => (Array.isArray(it.keywords) ? it.keywords.join(', ') : ''),
  fields: [
    {
      name: 'name',
      label: 'Topic / Area',
      type: 'text',
      placeholder: 'e.g. Open Source, Outdoor Activities, Music',
      required: true,
      gridSpan: 2,
    },
    {
      name: 'keywords',
      label: 'Keywords / Specifics',
      type: 'tags',
      placeholder: 'Type a keyword and press Enter (e.g. Linux Kernel, Trail Running, Piano)…',
      gridSpan: 2,
    },
  ],
}
