'use client'

import { cn } from 'cn'
import { useId, type CSSProperties, type ReactNode } from 'react'

export interface Option<Value> {
  readonly value: Value
  /** Come si chiama: si legge fermandoci il mouse, e lo dice chi legge ad alta voce. */
  readonly name: string
  readonly off?: boolean
  /** Il suo colore, per la classe `swatch`: `--tint`. */
  readonly style?: CSSProperties
}

interface PickOneProps<Value extends string | number> {
  readonly label: string
  readonly options: readonly Option<Value>[]
  readonly chosen: Value
  readonly onPick: (value: Value) => void
  /** Che cosa si vede di ognuna. */
  readonly children: (option: Option<Value>) => ReactNode
  /** Com'è fatta ognuna: `press` o `swatch`, che scelte si vedono da sole, e le sue misure. */
  readonly look: string
  /** Come stanno insieme. */
  readonly className?: string
}

/** Una scelta sola fra poche, tutte in vista. Con Tab ci si arriva e se ne esce, con le frecce si cambia: sono i pulsanti a scelta del browser. */
export function PickOne<Value extends string | number>({ label, options, chosen, onPick, children, look, className }: PickOneProps<Value>) {
  const group = useId()
  return (
    <div role="radiogroup" aria-label={label} className={className}>
      {options.map((option) => (
        <label key={option.value} title={option.name} className={cn('relative block', !option.off && 'cursor-pointer')}>
          <input
            type="radio" name={group} aria-label={option.name} className="peer sr-only"
            checked={option.value === chosen} disabled={option.off} onChange={() => onPick(option.value)}
          />
          <span style={option.style} className={cn('grid place-items-center peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring', look)}>
            {children(option)}
          </span>
        </label>
      ))}
    </div>
  )
}
