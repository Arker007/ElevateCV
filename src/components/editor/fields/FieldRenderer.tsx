import { TextField, TextAreaField, DateField, TagInput, RatingField, Labeled } from './Inputs'
import { RichTextEditor } from './RichTextEditor'
import { BulletsEditor } from './BulletsEditor'
import { LogoPicker } from './LogoPicker'
import type { FieldDefinition } from '@/core/sections/types'

interface FieldRendererProps {
  field: FieldDefinition
  value: unknown
  item: Record<string, unknown>
  onChange: (value: unknown) => void
  onItemPatch?: (patch: Record<string, unknown>) => void
}

export function FieldRenderer({ field, value, item, onChange, onItemPatch }: FieldRendererProps) {
  // Check smart conditional predicate
  if (field.when && !field.when(item)) {
    return null
  }

  const strValue = typeof value === 'string' ? value : value == null ? '' : String(value)

  switch (field.type) {
    case 'text':
    case 'email':
    case 'phone':
      return (
        <TextField
          label={field.label}
          value={strValue}
          placeholder={field.placeholder}
          hint={field.hint}
          onChange={onChange}
        />
      )

    case 'url':
      return (
        <TextField
          label={field.label}
          type="url"
          value={strValue}
          placeholder={field.placeholder || 'https://…'}
          hint={field.hint}
          onChange={onChange}
        />
      )

    case 'textarea':
      return (
        <TextAreaField
          label={field.label}
          value={strValue}
          placeholder={field.placeholder}
          rows={field.rows || 3}
          onChange={onChange}
        />
      )

    case 'richtext':
      return (
        <Labeled label={field.label} hint={field.hint}>
          <RichTextEditor
            value={strValue}
            placeholder={field.placeholder}
            minHeight={field.minHeight || 60}
            onChange={onChange}
          />
        </Labeled>
      )

    case 'date':
      return (
        <DateField
          label={field.label}
          value={strValue}
          allowPresent={field.allowPresent}
          singleWith={field.singleWith ? String(item[field.singleWith] ?? '') : undefined}
          onChange={onChange}
        />
      )

    case 'select':
      return (
        <Labeled label={field.label} hint={field.hint}>
          <select
            className="input h-9 w-full min-w-0 px-2.5 text-sm"
            value={strValue}
            onChange={(e) => onChange(e.target.value)}
          >
            {field.placeholder && <option value="">{field.placeholder}</option>}
            {(field.options || []).map((opt) => {
              const label = typeof opt === 'string' ? opt : opt.label
              const val = typeof opt === 'string' ? opt : opt.value
              return (
                <option key={val} value={val}>
                  {label}
                </option>
              )
            })}
          </select>
        </Labeled>
      )

    case 'tags':
    case 'multiselect':
      return (
        <TagInput
          label={field.label}
          value={Array.isArray(value) ? (value as string[]) : []}
          placeholder={field.placeholder}
          onChange={onChange}
        />
      )

    case 'rating':
      return (
        <RatingField
          label={field.label}
          value={typeof value === 'number' ? value : 0}
          onChange={onChange}
        />
      )

    case 'logo':
      return (
        <LogoPicker
          label={field.label}
          value={strValue}
          onChange={onChange}
        />
      )

    case 'bullets':
      return (
        <Labeled label={field.label} hint={field.hint}>
          <BulletsEditor
            bullets={Array.isArray(value) ? (value as string[]) : []}
            placeholder={field.placeholder || 'e.g. Led redesign of core microservice architecture…'}
            onChange={onChange}
          />
        </Labeled>
      )

    case 'toggle':
      return (
        <Labeled label={field.label} hint={field.hint}>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              checked={Boolean(value)}
              onChange={(e) => onChange(e.target.checked)}
            />
            {field.placeholder || field.label}
          </label>
        </Labeled>
      )

    default:
      return (
        <TextField
          label={field.label}
          value={strValue}
          placeholder={field.placeholder}
          onChange={onChange}
        />
      )
  }
}
