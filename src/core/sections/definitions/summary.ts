import type { SectionDefinition } from '../types'

export const summaryDefinition: SectionDefinition = {
  id: 'summary',
  type: 'standard',
  label: 'Professional Summary',
  singularLabel: 'summary',
  icon: 'AlignLeft',
  description: 'A compelling high-level statement summarizing your core expertise, career highlights, and value.',
  category: 'Core',
  supportsMultipleEntries: false,
  supportsRichText: true,
  supportsDates: false,
  supportsReordering: false,
  supportsVisibility: true,
  defaultEntry: () => ({
    summary: '',
  }),
  itemTitle: () => 'Professional Summary',
  fields: [
    {
      name: 'summary',
      label: 'Summary / Profile Statement',
      type: 'richtext',
      minHeight: 120,
      placeholder: 'Experienced software engineer with 6+ years specializing in distributed systems, high-throughput APIs, and team leadership…',
      gridSpan: 2,
    },
  ],
}
