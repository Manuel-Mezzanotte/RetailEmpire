'use client'

import { Search } from 'lucide-react'
import { Icon } from './icon'

interface SearchFieldProps {
  /** Che cosa si cerca: «Cerca un arredo». Si legge dentro la casella finché è vuota. */
  readonly label: string
  readonly value: string
  readonly onChange: (value: string) => void
}

/** La ricerca c'è solo fra gli arredi, fra i prodotti e nel manuale (SC-09). */
export function SearchField({ label, value, onChange }: SearchFieldProps) {
  return (
    <label className="relative block w-67.5 shrink-0">
      <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-muted-foreground"><Icon of={Search} /></span>
      <input
        role="searchbox"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        autoComplete="off"
        className="field h-11.5 w-full pr-3 pl-11 text-base low:h-10"
      />
    </label>
  )
}
