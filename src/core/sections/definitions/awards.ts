import { uid } from '@/shared/utils'
import type { SectionDefinition } from '../types'

export const awardsDefinition: SectionDefinition = {
  id: 'awards',
  type: 'standard',
  label: 'Awards & Honors',
  singularLabel: 'award',
  icon: 'Award',
  description: 'Add honors, competition wins, academic distinctions, and company recognitions.',
  category: 'Achievements',
  supportsMultipleEntries: true,
  supportsRichText: true,
  supportsDates: true,
  supportsReordering: true,
  supportsVisibility: true,
  defaultEntry: () => ({
    id: uid(),
    title: '',
    awarder: '',
    date: '',
    summary: '',
  }),
  itemTitle: (it) => String(it.title || 'New award'),
  itemSubtitle: (it) => String(it.awarder || ''),
  fields: [
    {
      name: 'title',
      label: 'Award Name',
      type: 'text',
      placeholder: 'e.g. Engineering Excellence Award / Dean’s List',
      required: true,
      gridSpan: 2,
    },
    {
      name: 'awarder',
      label: 'Issuer / Presenter',
      type: 'text',
      placeholder: 'e.g. Vertex Labs / University',
      gridSpan: 1,
    },
    {
      name: 'date',
      label: 'Date Awarded',
      type: 'date',
      gridSpan: 1,
    },
    {
      name: 'summary',
      label: 'Description / Context',
      type: 'richtext',
      minHeight: 50,
      placeholder: 'Describe why you earned this recognition…',
      gridSpan: 2,
    },
  ],
}
