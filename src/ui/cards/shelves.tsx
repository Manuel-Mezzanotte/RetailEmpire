'use client'

import { cn } from 'cn'
import { Fragment, useState } from 'react'
import { nameOf } from '@/catalog'
import type { FurnitureModel } from '@/shared/catalog'
import type { ShelfCard } from '@/shared/pages/furniture'
import { cards, format } from '@/text'
import { ProductName } from '../game/names'
import { useLanguage, useTexts } from '../language'
import { leaveAfterClick } from '../parts/button'
import { isDoor, same, sidesOf, type Side } from './layout'

interface ShelvesProps {
  readonly model: FurnitureModel
  /** Il ripiano 1 è il primo (CA-11). */
  readonly shelves: readonly ShelfCard[]
  /** I numeri di quelli scelti. */
  readonly chosen?: readonly number[]
  /** Si è scelto un ripiano, una porta intera o tutto. Senza, come quando il ripiano è uno solo, si clicca il nome del prodotto (SC-13). */
  readonly onChoose?: (shelves: readonly number[]) => void
}

/** I ripiani di un arredo disegnati al loro posto, come nel negozio (SC-60); in magazzino sono i suoi moduli. */
export function Shelves({ model, shelves, chosen = [], onChoose }: ShelvesProps) {
  const { buttons, words } = useTexts(cards).shelves, sides = sidesOf(model), all = shelves.map((_, index) => index + 1)
  const head = { chosen, onChoose }
  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {all.length > 1 && onChoose && <Head {...head} shelves={all}>{buttons.all}</Head>}
      {sides.map((columns, side) => (
        <Fragment key={side}>
          {sides.length > 1 && <p className="bg-muted px-3 py-0.5 text-sm font-semibold text-muted-foreground">{side === 0 ? words.front : words.back}</p>}
          <Columns model={model} columns={columns} shelves={shelves} chosen={chosen} onChoose={onChoose} />
        </Fragment>
      ))}
    </div>
  )
}

/** Le colonne di un lato, una accanto all'altra. Con tre o più porte se ne vede una alla volta, scelta in cima con il suo numero (SC-198). */
function Columns({ model, columns, shelves, chosen = [], onChoose }: ShelvesProps & { readonly columns: Side }) {
  const { buttons, words } = useTexts(cards).shelves, [last, setLast] = useState(0)
  const many = columns.length > 2, inside = columns.findIndex((column) => chosen.length < shelves.length && chosen.some((shelf) => column.includes(shelf)))
  const at = inside < 0 ? last : inside, shown = many ? [columns[at]] : columns, head = { chosen, onChoose }
  return (
    <>
      {many && (
        <div className="flex divide-x divide-border">
          {columns.map((column, index) => (
            <Head
              key={index} {...head} shelves={column} name={words.door({ door: index + 1 })} isShown={index === at}
              onChoose={(door) => {
                setLast(index)
                onChoose?.(door)
              }}
            >
              {String(index + 1)}
            </Head>
          ))}
        </div>
      )}
      {columns.length === 2 && columns.every((column) => isDoor(model, column)) && onChoose && (
        <div className="grid grid-cols-2 divide-x divide-border">
          <Head {...head} shelves={columns[0]}>{buttons.leftDoor}</Head>
          <Head {...head} shelves={columns[1]}>{buttons.rightDoor}</Head>
        </div>
      )}
      {/* le righe sono in fila da una porta all'altra, come le mensole di un frigo; con Tab si passa dall'alto in basso, poi alla colonna accanto */}
      <ol className="grid grid-flow-col" style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${shown[0].length}, auto)` }}>
        {shown.flatMap((column, index) => column.map((shelf, row) => (
          <li key={shelf} value={shelf} className={cn('grid', row > 0 && 'border-t border-border', index > 0 && 'border-l border-border')}>
            <Shelf card={shelves[shelf - 1]} isModule={model.category === 'stockroom'} isNarrow={shown.length > 1} isIn={chosen.length > 1 && chosen.includes(shelf)} isChosen={shelves.length > 1 && same(chosen, [shelf])} onChoose={onChoose && shelves.length > 1 ? () => onChoose([shelf]) : undefined} />
          </li>
        )))}
      </ol>
    </>
  )
}

interface HeadProps extends Pick<ShelvesProps, 'chosen' | 'onChoose'> {
  /** I ripiani che si scelgono da qui. */
  readonly shelves: readonly number[]
  readonly children: string
  readonly name?: string
  /** Il numero di una porta è segnato finché è quella che si vede, anche se si è scelto un suo ripiano solo. */
  readonly isShown?: boolean
}
/** «Tutto», «Porta destra»: scelgono più ripiani insieme. */
function Head({ shelves, chosen = [], onChoose, children, name, isShown }: HeadProps) {
  const isChosen = same(chosen, shelves)
  return (
    <button
      type="button" aria-label={name} title={name} aria-pressed={isChosen} aria-current={isShown || undefined}
      className={cn(
        'min-h-8 w-full cursor-pointer px-2 py-1 text-sm font-semibold transition-colors',
        isChosen ? 'bg-primary text-primary-foreground' : isShown ? 'bg-card text-primary inset-shadow-[0_-3px_var(--color-primary)]' : 'bg-muted hover:bg-accent',
      )}
      onClick={(event) => {
        leaveAfterClick(event)
        onChoose?.(shelves)
      }}
    >
      {children}
    </button>
  )
}

interface ShelfProps {
  readonly card: ShelfCard
  /** Un modulo dice se è assegnato o libero (SC-59). Libero può avere della merce lo stesso: ce l'ha messa una consegna (ME-39). */
  readonly isModule: boolean
  /** Accanto ce n'è un altro: il nome sta sopra e i pezzi sotto. */
  readonly isNarrow: boolean
  readonly isIn: boolean
  readonly isChosen: boolean
  readonly onChoose?: () => void
}
/** Un ripiano: prodotto, pezzi e quanti ce ne stanno. Il posto del «!» c'è sempre: quando compare non sposta niente. In magazzino non serve. */
function Shelf({ card: { product, label, units, holds, missing }, isModule, isNarrow, isIn, isChosen, onChoose }: ShelfProps) {
  const { words } = useTexts(cards).shelves, language = useLanguage(), name = product ? nameOf(product)[language] : isModule ? words.freeModule : words.noProduct
  const quiet = isChosen ? 'text-primary-foreground' : 'text-muted-foreground'
  // i pezzi di un altro prodotto restano dove sono, anche se il cartellino è già cambiato (ME-42, ME-50)
  const after = !product ? null : label !== null && label !== product ? words.then({ product: label }) : isModule ? (label ? words.assigned : words.free) : label ? null : words.thenNothing
  return (
    <div
      data-in={isIn || undefined}
      className={cn(
        'relative flex min-h-10 items-center gap-2 py-1 text-sm/tight transition-colors', isNarrow ? 'pr-1.5 pl-2.5' : 'pr-2.5 pl-3',
        isChosen ? 'bg-primary text-primary-foreground [--color-ring:var(--color-primary-foreground)]' : isIn ? 'bg-accent' : onChoose && 'hover:bg-accent',
      )}
    >
      <div className={cn('flex min-w-0 flex-1', isNarrow ? 'flex-col' : 'flex-wrap items-center gap-x-2')}>
        {onChoose ? (
          <button
            type="button" aria-pressed={isChosen}
            // si clicca tutto il ripiano, non solo il nome
            className={cn('cursor-pointer text-left after:absolute after:inset-0', !product && quiet)}
            onClick={(event) => {
              leaveAfterClick(event)
              onChoose()
            }}
          >
            {name}
          </button>
        ) : product ? <ProductName product={product} /> : <span className={quiet}>{name}</span>}
        {after && <span className={quiet}>{after}</span>}
        {product && <span className={cn('font-semibold tabular-nums', !isNarrow && 'ml-auto')}>{format[language].filled(units, holds)}</span>}
      </div>
      {missing ? <span role="img" title={words.finished} aria-label={words.finished} className="grid size-5 shrink-0 place-items-center rounded-full bg-urgent font-semibold text-white">!</span> : !isModule && <span className="size-5 shrink-0" />}
    </div>
  )
}
