import { uid } from '@/shared/utils'
import type { SectionDefinition } from '../types'

export const certificatesDefinition: SectionDefinition = {
  id: 'certificates',
  type: 'standard',
  label: 'Certifications',
  singularLabel: 'certificate',
  icon: 'BadgeCheck',
  description: 'List industry certifications, licenses, and official credentials.',
  category: 'Achievements',
  supportsMultipleEntries: true,
  supportsRichText: false,
  supportsDates: true,
  supportsReordering: true,
  supportsVisibility: true,
  defaultEntry: () => ({
    id: uid(),
    name: '',
    issuer: '',
    date: '',
    url: '',
  }),
  itemTitle: (it) => String(it.name || 'New certificate'),
  itemSubtitle: (it) => String(it.issuer || ''),
  fields: [
    {
      name: 'name',
      label: 'Certification Name',
      type: 'text',
      placeholder: 'e.g. AWS Certified Solutions Architect',
      required: true,
      gridSpan: 2,
    },
    {
      name: 'issuer',
      label: 'Issuing Organization',
      type: 'text',
      placeholder: 'e.g. Amazon Web Services',
      gridSpan: 1,
    },
    {
      name: 'date',
      label: 'Issue Date',
      type: 'date',
      gridSpan: 1,
    },
    {
      name: 'url',
      label: 'Credential / Verification URL',
      type: 'url',
      placeholder: 'e.g. https://www.credly.com/badges/…',
      gridSpan: 2,
    },
  ],
}
