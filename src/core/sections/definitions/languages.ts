import { uid } from '@/shared/utils'
import type { SectionDefinition } from '../types'

export const languagesDefinition: SectionDefinition = {
  id: 'languages',
  type: 'standard',
  label: 'Languages',
  singularLabel: 'language',
  icon: 'Globe',
  description: 'Add languages and communication fluency levels.',
  category: 'Skills',
  supportsMultipleEntries: true,
  supportsRichText: false,
  supportsDates: false,
  supportsReordering: true,
  supportsVisibility: true,
  defaultEntry: () => ({
    id: uid(),
    language: '',
    fluency: '',
    rating: undefined,
  }),
  itemTitle: (it) => String(it.language || 'New language'),
  itemSubtitle: (it) => String(it.fluency || ''),
  fields: [
    {
      name: 'language',
      label: 'Language',
      type: 'text',
      placeholder: 'e.g. English, Spanish, French, German',
      required: true,
      gridSpan: 1,
    },
    {
      name: 'fluency',
      label: 'Fluency / Proficiency',
      type: 'select',
      options: [
        'Native / Bilingual',
        'Fluent',
        'Professional Working',
        'Conversational',
        'Intermediate',
        'Basic',
        'Elementary',
      ],
      placeholder: 'Select level…',
      gridSpan: 1,
    },
    {
      name: 'rating',
      label: 'Level Meter (0–5, optional)',
      type: 'rating',
      gridSpan: 2,
    },
  ],
}
