import { uid } from '@/shared/utils'
import type { SectionDefinition } from '../types'

export const referencesDefinition: SectionDefinition = {
  id: 'references',
  type: 'standard',
  label: 'References',
  singularLabel: 'reference',
  icon: 'Quote',
  description: 'Provide contact details for professional references or state availability.',
  category: 'Professional',
  supportsMultipleEntries: true,
  supportsRichText: false,
  supportsDates: false,
  supportsReordering: true,
  supportsVisibility: true,
  defaultEntry: () => ({
    id: uid(),
    name: '',
    reference: '',
  }),
  itemTitle: (it) => String(it.name || 'New reference'),
  itemSubtitle: (it) => String(it.reference || ''),
  fields: [
    {
      name: 'name',
      label: 'Reference Name / Title',
      type: 'text',
      placeholder: 'e.g. Jane Doe — Engineering Director at Vertex Labs',
      required: true,
      gridSpan: 2,
    },
    {
      name: 'reference',
      label: 'Details / Recommendation / Statement',
      type: 'textarea',
      rows: 3,
      placeholder: 'e.g. "Jane was my direct supervisor for 3 years..." or "Available upon request"',
      gridSpan: 2,
    },
  ],
}
