import type { ReactNode } from 'react'

export type FieldType =
  | 'text'
  | 'textarea'
  | 'richtext'
  | 'date'
  | 'daterange'
  | 'select'
  | 'multiselect'
  | 'tags'
  | 'rating'
  | 'logo'
  | 'bullets'
  | 'toggle'
  | 'url'
  | 'email'
  | 'phone'

export interface SelectOption {
  label: string
  value: string
}

export interface FieldDefinition<T = Record<string, unknown>> {
  name: string
  label: string
  type: FieldType
  placeholder?: string
  hint?: string
  required?: boolean
  options?: SelectOption[] | string[]
  allowPresent?: boolean
  singleWith?: string
  rows?: number
  minHeight?: number
  gridSpan?: 1 | 2 // 1 = half width (grid col), 2 = full width
  defaultValue?: unknown
  /** Smart conditional predicate: when returned false, field is hidden/disabled */
  when?: (item: T) => boolean
}

export interface SectionDefinition<T = Record<string, unknown>> {
  id: string
  type: 'standard' | 'custom'
  label: string
  singularLabel: string
  icon: string
  description: string
  category: 'Core' | 'Career' | 'Education' | 'Skills' | 'Achievements' | 'Professional' | 'Academic' | 'Additional' | 'Custom'
  supportsMultipleEntries: boolean
  supportsRichText?: boolean
  supportsDates?: boolean
  supportsReordering?: boolean
  supportsVisibility?: boolean
  fields: FieldDefinition<T>[]
  defaultEntry: () => T
  itemTitle: (item: T) => string
  itemSubtitle?: (item: T) => string
  displayOptions?: {
    showDates?: boolean
    showLocation?: boolean
    showSummary?: boolean
    showBadges?: boolean
    showKeywords?: boolean
  }
}
