'use client'

import { cn } from 'cn'
import type { ReactNode } from 'react'
import { Scroller, type Point } from '../parts/scroller'

/** Quante tessere per fila (SC-170): arredi 4, prodotti da ordinare 5, prezzi e magazzino 3. Strette ne perdono una, larghe ne guadagnano. */
const COLUMNS = {
  build: 'grid-cols-4 min-[1560px]:grid-cols-5 min-[1840px]:grid-cols-6',
  order: 'grid-cols-5 narrow:grid-cols-4 min-[1560px]:grid-cols-6 min-[1840px]:grid-cols-7',
  wide: 'grid-cols-3 narrow:grid-cols-2 min-[1840px]:grid-cols-4',
  half: 'grid-cols-2',
  racks: 'grid-cols-3 min-[1840px]:grid-cols-4',
} as const

interface CatalogProps {
  /** `build` per gli arredi, `order` per i prodotti da ordinare, `wide` per prezzi e magazzino, `half` accanto a un pannello, `racks` per gli scaffali del retro. */
  readonly columns: keyof typeof COLUMNS
  /** Ogni tessera è un `<li className="tile …">`, o un `<li>` con dentro un `TileButton`. */
  readonly children: ReactNode
  /** Dov'era arrivata a scorrere, per ritrovarla lì. */
  readonly point?: Point
  readonly className?: string
}

/** Un catalogo in tessere, che scorre dentro la pagina (SC-72): l'ultima fila si vede tagliata, e così si capisce che continua. */
export function Catalog({ columns, children, point, className }: CatalogProps) {
  return <Scroller point={point}><Tiles columns={columns} className={className}>{children}</Tiles></Scroller>
}

const Tiles = ({ columns, children, className }: Omit<CatalogProps, 'point'>) => <ul className={cn('grid gap-x-3.25 gap-y-3.5', COLUMNS[columns], className)}>{children}</ul>

/**
 * Lo stesso catalogo, con il nome del reparto che si guarda sempre in cima. Ogni reparto è un elenco suo: il suo titolo ci resta dentro, e quando
 * arriva il prossimo se ne va verso l'alto insieme alle sue tessere, invece di restargli sotto.
 */
export function CatalogGroups({ columns, groups, point }: { readonly groups: readonly { readonly id: string; readonly name: string; readonly tiles: ReactNode }[] } & Pick<CatalogProps, 'columns' | 'point'>) {
  return (
    <Scroller point={point}>
      <div className="grid gap-y-3.5">
        {groups.map(({ id, name, tiles }) => <Tiles key={id} columns={columns}><CatalogTitle stays>{name}</CatalogTitle>{tiles}</Tiles>)}
      </div>
    </Scroller>
  )
}

interface CatalogTitleProps {
  readonly children: string
  /** Resta in cima finché si scorre il suo elenco: accanto c'è posto per altro, che sta fermo. Lo usa `CatalogGroups`. */
  readonly stays?: boolean
}
/** Il nome di un reparto in mezzo a un catalogo, «Banco frigo»: largo quanto la pagina. */
export const CatalogTitle = ({ children, stays = false }: CatalogTitleProps) => (
  // se resta, sta attaccato al bordo di ciò che scorre, che comincia 8 px più su, copre anche ciò che sporge dalle tessere, e arriva fino alla prima fila
  <li className={cn('strong col-span-full leading-none', stays ? 'catalog-title sticky -top-2 z-10 -mx-2 -mt-2 -mb-3.5 h-17 text-[22px] low:h-15.5 low:text-[21px]' : 'pt-1 pl-1 text-[21px] not-first:pt-3')}>
    {stays ? <span className="flex size-full items-center px-3 pt-2 pb-3.5">{children}</span> : children}
  </li>
)

/**
 * I nomi di prima, per `build-section.tsx` e `product-grid.tsx`: tutto l'elenco sta in una pagina sola e scorre, quindi `GridPager` non mostra
 * niente. Se ne vanno quando quelle due pagine usano `Catalog`.
 */
export interface GridPage { readonly from: number; readonly to: number }
type Pages = (items: number, first: number) => GridPage
export const useGridPage: Pages = (items) => ({ from: 0, to: items })
export const GridPager: (props: { readonly grid: GridPage; readonly onFirst: (first: number) => void }) => null = () => null
export const Grid = ({ children }: { readonly grid: GridPage; readonly count: number; readonly children: ReactNode }) => <Catalog columns="build">{children}</Catalog>

interface BoxProps {
  readonly picture: ReactNode
  /** Il nome, e sotto una riga. */
  readonly children: ReactNode
  /** Il prezzo e il pulsante. */
  readonly foot: ReactNode
}

/** La tessera di un arredo (SC-74): l'immagine, il nome, una riga, e in fondo il prezzo con il pulsante. */
export function Box({ picture, children, foot }: BoxProps) {
  return (
    <li className="tile grid grid-rows-[140px_1fr_44px] gap-1.75 p-2 pb-3 leading-[1.15] low:grid-rows-[96px_1fr_44px]">
      {picture}
      <div className="px-1.25">{children}</div>
      <div className="flex items-center justify-between gap-x-3 pr-0.75 pl-1.25">{foot}</div>
    </li>
  )
}
