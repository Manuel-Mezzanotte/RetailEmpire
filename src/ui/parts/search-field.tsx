'use client'

import { cn } from 'cn'
import { Search, X } from 'lucide-react'
import { useRef } from 'react'
import { parts } from '@/text'
import { useTexts } from '../language'
import { Icon } from './icon'

interface SearchFieldProps {
  /** Che cosa si cerca: «Cerca un arredo». Si legge dentro la casella finché è vuota. */
  readonly label: string
  readonly value: string
  readonly onChange: (value: string) => void
  /** Quanto è larga, se non basta la solita. */
  readonly className?: string
}

/** La ricerca c'è solo fra gli arredi, fra i prodotti, in «Che cosa ci metti?» e nel manuale (SC-09). La ✕ la svuota, e si può riscrivere subito. */
export function SearchField({ label, value, onChange, className }: SearchFieldProps) {
  const { words } = useTexts(parts), input = useRef<HTMLInputElement>(null)
  return (
    <span className={cn('relative block w-67.5 shrink-0', className)}>
      <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-muted-foreground"><Icon of={Search} /></span>
      <input
        ref={input}
        role="searchbox"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        autoComplete="off"
        className={cn('field h-11.5 w-full pl-11 text-base low:h-10', value ? 'pr-11 text-lg font-semibold' : 'pr-3')}
      />
      {value && (
        <button
          type="button" aria-label={words.clear} title={words.clear} className="absolute inset-y-0 right-1 grid w-9 cursor-pointer place-items-center rounded-xl"
          onClick={() => {
            onChange('')
            input.current?.focus()
          }}
        >
          <Icon of={X} />
        </button>
      )}
    </span>
  )
}
