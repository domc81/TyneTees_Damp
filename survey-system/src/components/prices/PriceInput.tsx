import { NumberField } from '@/components/admin/NumberField'
import { formatPrice, formatValue, toDisplay, toStored, type FieldKind } from '@/lib/price-book'

interface PriceInputProps {
  label: string
  kind: FieldKind
  /** Stored value now, draft if there is one */
  value: number
  saved: number
  min: number
  max: number
  editable: boolean
  onChange: (stored: number) => void
}

export function PriceInput({ label, kind, value, saved, min, max, editable, onChange }: PriceInputProps) {
  if (!editable) return <p className="text-base font-medium tabular-nums text-white">{formatValue(kind, value)}</p>
  return (
    <div className="text-right">
      <div className="flex items-center justify-end gap-1.5 text-white/60">
        {kind === 'money' && <span aria-hidden="true">£</span>}
        <NumberField
          value={toDisplay(kind, value)}
          onCommit={(shown) => onChange(toStored(kind, shown))}
          min={min}
          max={max}
          aria-label={label}
          className="input-field min-h-11 !w-28 text-right tabular-nums"
        />
        {kind !== 'money' && <span aria-hidden="true">%</span>}
      </div>
      {value !== saved && (
        <p className="mt-1 text-xs text-amber-300">Was {kind === 'money' ? formatPrice(saved) : formatValue(kind, saved)}</p>
      )}
    </div>
  )
}
