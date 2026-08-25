import type { SectionDefinition } from '@/core/sections/types'
import { FieldRenderer } from './fields/FieldRenderer'

interface EntryEditorProps {
  definition: SectionDefinition
  item: Record<string, unknown>
  onChange: (updatedItem: Record<string, unknown>) => void
}

export function EntryEditor({ definition, item, onChange }: EntryEditorProps) {
  const handleFieldChange = (fieldName: string, value: unknown) => {
    onChange({
      ...item,
      [fieldName]: value,
    })
  }

  const handlePatch = (patch: Record<string, unknown>) => {
    onChange({
      ...item,
      ...patch,
    })
  }

  // Split fields into grid groups (gridSpan 1 = col-span-1 in a 2-col grid, gridSpan 2 = col-span-2)
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
      {definition.fields.map((field) => {
        const spanClass = field.gridSpan === 1 ? 'col-span-1' : 'col-span-1 sm:col-span-2'
        const val = item[field.name]

        return (
          <div key={field.name} className={spanClass}>
            <FieldRenderer
              field={field}
              value={val}
              item={item}
              onChange={(v) => handleFieldChange(field.name, v)}
              onItemPatch={handlePatch}
            />
          </div>
        )
      })}
    </div>
  )
}
