'use client'

import type { ReactNode } from 'react'
import { Pager } from '../parts/pager'
import { Scroller } from '../parts/scroller'
import { gridFor, useWindowSize } from '../window-size'

/** Che cosa si vede di un elenco in riquadri, a pagine (SC-72). */
export interface GridPage {
  readonly columns: number
  readonly rows: number
  readonly page: number
  readonly pages: number
  /** Il primo e l'ultimo riquadro di questa pagina, come li vuole `slice`. */
  readonly from: number
  readonly to: number
}

/** `first`: il primo riquadro da vedere. Resta quello anche se si allarga la finestra, e in una pagina ne entrano di più. */
export function useGridPage(items: number, first: number): GridPage {
  const { columns, rows } = gridFor(useWindowSize()), perPage = columns * rows, pages = Math.ceil(items / perPage)
  const page = Math.max(0, Math.min(Math.floor(first / perPage), pages - 1))
  return { columns, rows, page, pages, from: page * perPage, to: (page + 1) * perPage }
}

/** «‹ 1 / 2 ›», sulla riga della ricerca: lì non si sposta quando cambia ciò che sta sotto. */
export function GridPager({ grid: { page, pages, from, to }, onFirst }: { readonly grid: GridPage; readonly onFirst: (first: number) => void }) {
  return <Pager page={page} pages={pages} onPage={(next) => onFirst(next * (to - from))} />
}

/** I riquadri di una pagina. `count`: quanti sono; ognuno è un `Box`. */
export function Grid({ grid: { columns, rows }, count, children }: { readonly grid: GridPage; readonly count: number; readonly children: ReactNode }) {
  const used = Math.ceil(count / columns)
  return (
    <Scroller>
      <ul
        className="grid gap-between"
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          // ogni riquadro ha tre righe, in fila con quelle dei vicini: l'immagine, il nome, il prezzo. Lo spazio che avanza va all'immagine
          gridTemplateRows: `repeat(${used}, minmax(var(--spacing-miniature), 1fr) auto auto)`,
          // una pagina a metà ne riempie solo metà: i riquadri sono grandi uguali in ogni categoria
          minHeight: `calc((100% + var(--spacing-between)) * ${used / rows} - var(--spacing-between))`,
        }}
      >
        {children}
      </ul>
    </Scroller>
  )
}

interface BoxProps {
  readonly picture: ReactNode
  /** Il nome, e sotto una riga. */
  readonly children: ReactNode
  /** Il prezzo e il pulsante. */
  readonly foot: ReactNode
}

/** Un riquadro: un arredo (SC-74) o un prodotto (SC-77). */
export function Box({ picture, children, foot }: BoxProps) {
  return (
    <li className="relative row-span-3 grid grid-rows-subgrid gap-y-0 rounded-2xl border border-border bg-card p-2.5 text-card-foreground transition-[box-shadow,border-color] hover:border-input hover:shadow-md">
      {picture}
      <div className="mt-1.5">{children}</div>
      <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3">{foot}</div>
    </li>
  )
}
