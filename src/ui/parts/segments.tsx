'use client'

import { leaveAfterClick } from './button'

interface Segment<Id> {
  readonly id: Id
  readonly name: string
  /** Perché adesso non si può scegliere: resta al suo posto, spento (SC-10). Si legge fermandoci il mouse. */
  readonly why?: string | null
  /** La lingua in cui è scritto, se non è quella del gioco. */
  readonly lang?: string
}
interface SegmentsProps<Id> {
  /** Che cosa si sceglie: lo dice chi legge ad alta voce. */
  readonly label: string
  readonly all: readonly Segment<Id>[]
  readonly chosen: Id
  readonly onChoose: (id: Id) => void
  readonly small?: boolean
}

/** Poche scelte in fila, tutte in vista: una è quella che vale. */
export function Segments<Id extends string | number>({ label, all, chosen, onChoose, small = false }: SegmentsProps<Id>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {all.map(({ id, name, why, lang }) => (
        <button
          key={id}
          type="button"
          lang={lang}
          title={why ?? undefined}
          aria-disabled={why ? true : undefined}
          aria-pressed={id === chosen}
          onClick={(event) => {
            leaveAfterClick(event)
            if (!why) onChoose(id)
          }}
          className={`min-h-8 cursor-pointer rounded-lg px-3 font-semibold text-muted-foreground tabular-nums transition-colors not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-foreground aria-disabled:cursor-default aria-disabled:line-through aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary aria-pressed:hover:text-primary-foreground ${small ? 'text-sm' : ''}`}
        >
          {name}
        </button>
      ))}
    </div>
  )
}
