'use client'

import { leaveAfterClick } from './button'

interface TabsProps<Id extends string> {
  /** Che cosa si sceglie: lo dice chi legge ad alta voce. */
  readonly label: string
  readonly all: readonly { readonly id: Id; readonly name: string }[]
  readonly chosen: Id | null
  readonly onChoose: (id: Id) => void
}

/** Le pagine della sezione aperta (SC-70): in fila nella cornice del tablet, sotto i nomi delle sezioni. */
export function Tabs<Id extends string>({ label, all, chosen, onChoose }: TabsProps<Id>) {
  return (
    // comincia dove cominciano le sezioni, dopo il simbolo del negozio
    <nav aria-label={label} className="flex shrink-0 gap-1 pr-3 pb-1 pl-15">
      {all.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-current={id === chosen ? 'page' : undefined}
          className="min-h-8 cursor-pointer rounded-lg px-4 font-semibold text-white/80 transition-colors hover:bg-white/15 hover:text-white aria-[current=page]:bg-white/20 aria-[current=page]:text-white"
          onClick={(event) => {
            leaveAfterClick(event)
            onChoose(id)
          }}
        >
          {name}
        </button>
      ))}
    </nav>
  )
}
