'use client'

import { cn } from 'cn'
import { Fragment, useState } from 'react'
import { nameOf } from '@/catalog'
import type { FurnitureModel } from '@/shared/catalog'
import type { ShelfCard } from '@/shared/pages/furniture'
import { cards, format } from '@/text'
import { Cutout, Miniature } from '../game/miniature'
import { useLanguage, useTexts } from '../language'
import { FillBar } from '../parts/fill-bar'
import { Picture } from '../parts/picture'
import { ModuleTile, ShortName } from '../parts/product-tiles'
import { Segments, type Segment } from '../parts/segments'
import { ChosenMark, EmptySpot, Tile, TileButton } from '../parts/tile'
import { placeName } from './chosen-name'
import { isDoor, isRack, same, sidesOf, type Side } from './layout'

interface ShelvesProps {
  readonly model: FurnitureModel
  /** Il ripiano 1 è il primo (CA-11). */
  readonly shelves: readonly ShelfCard[]
  /** I numeri di quelli scelti. Se sono tutti, nessuno è giallo: lo è «Tutto». */
  readonly chosen?: readonly number[]
  /** Si è scelto un ripiano, una porta intera o tutto. Cliccando quello già scelto si torna a tutto. */
  readonly onChoose: (shelves: readonly number[]) => void
  /** «Metti un prodotto», in un posto vuoto: apre subito l'elenco per quello. Senza, lo si sceglie e basta. */
  readonly onFill?: (shelf: number) => void
}

/** Fino a quanti ripiani si vedono grandi, con il nome del prodotto. */
const FEW = 2
/** Quante lettere, fra il nome e i due numeri quando è pieno, stanno su una riga sola: «Spaghetti 100 su 100» sì, «Mozzarella 200 su 200» no. */
const ONE_LINE = 15

/** I ripiani di un arredo disegnati al loro posto, come nel negozio (SC-60); in magazzino sono i suoi moduli. */
export function Shelves({ model, shelves, chosen = [], onChoose, onFill }: ShelvesProps) {
  const all = shelves.map((_, index) => index + 1), sides = sidesOf(model), isAll = chosen.length === all.length
  const shelf = (number: number, isWide: boolean) => {
    const isChosen = !isAll && chosen.includes(number)
    return <Shelf key={number} model={model} number={number} card={shelves[number - 1]} isBig={all.length <= FEW} isWide={isWide} isChosen={isChosen} onChoose={() => onChoose(isChosen && chosen.length === 1 ? all : [number])} onFill={onFill && (() => onFill(number))} />
  }
  return (
    <div className="flex flex-col gap-3 low:gap-2.25">
      {!isRack(model.id) && all.length > 1 && <Keys model={model} all={all} sides={sides} chosen={chosen} onChoose={onChoose} />}
      {all.length <= FEW
        ? (
          <Tile className="grid grid-cols-[112px_minmax(0,1fr)] gap-3 p-2.5 pb-3.25">
            <Miniature model={model.id} className="h-full" />
            <ol className="grid gap-2.75">{all.map((number) => shelf(number, true))}</ol>
          </Tile>
        )
        : sides.map((columns, side) => <Columns key={side} columns={columns} chosen={isAll ? [] : chosen} onChoose={onChoose} shelf={shelf} />)}
    </div>
  )
}

interface KeysProps extends Pick<ShelvesProps, 'model' | 'onChoose'> {
  readonly all: readonly number[]
  readonly sides: readonly Side[]
  readonly chosen: readonly number[]
}
/** «Tutto», e poi le porte, o il davanti e il dietro: scelgono più ripiani insieme (SC-60). */
function Keys({ model, all, sides, chosen, onChoose }: KeysProps) {
  const { buttons, words } = useTexts(cards).shelves, [columns] = sides
  const groups: readonly (readonly [string, readonly number[]])[] = sides.length > 1
    ? [[words.front, sides[0].flat()], [words.back, sides[1].flat()]]
    : columns.length === 2 && columns.every((column) => isDoor(model, column)) ? [[buttons.leftDoor, columns[0]], [buttons.rightDoor, columns[1]]] : []
  const keys: readonly (Segment<string> & { readonly shelves: readonly number[] })[] = [[buttons.all, all] as const, ...groups].map(([name, shelves]) => ({ id: name, name, shelves }))
  return <Segments size="small" label={words.which} all={keys} chosen={keys.find(({ shelves }) => same(shelves, chosen))?.id ?? null} onChoose={(id) => onChoose(keys.find((key) => key.id === id)?.shelves ?? all)} />
}

interface ColumnsProps {
  readonly columns: Side
  readonly chosen: readonly number[]
  readonly onChoose: (shelves: readonly number[]) => void
  readonly shelf: (number: number, isWide: boolean) => React.ReactNode
}
/** Le colonne di un lato, una accanto all'altra. Con tre o più porte se ne vede una alla volta, scelta in cima con il suo numero (SC-198). */
function Columns({ columns, chosen, onChoose, shelf }: ColumnsProps) {
  const { words } = useTexts(cards).shelves, [last, setLast] = useState(0)
  // quella del ripiano scelto; con «Tutto» resta quella che si stava guardando
  const many = columns.length > 2, inside = columns.findIndex((column) => chosen.some((number) => column.includes(number))), at = inside < 0 ? last : inside, shown = many ? [columns[at]] : columns
  return (
    <Fragment>
      {many && (
        <Segments
          size="small" label={words.doors} chosen={at} all={columns.map((_, index) => ({ id: index, name: String(index + 1) }))}
          onChoose={(index) => {
            setLast(index)
            onChoose(columns[index])
          }}
        />
      )}
      {/* le righe sono in fila da una porta all'altra, come le mensole di un frigo; con Tab si passa dall'alto in basso, poi alla colonna accanto */}
      <ol className="grid grid-flow-col gap-x-2.5 gap-y-2 pb-0.5 low:gap-y-1.25" style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${shown[0].length}, auto)` }}>
        {shown.flatMap((column) => column.map((number) => shelf(number, shown.length === 1)))}
      </ol>
    </Fragment>
  )
}

interface ShelfProps {
  readonly model: FurnitureModel
  readonly number: number
  readonly card: ShelfCard
  /** L'arredo ne ha uno o due: c'è posto per il nome e per «60 su 125». */
  readonly isBig: boolean
  /** Accanto non ce n'è un altro. */
  readonly isWide: boolean
  readonly isChosen: boolean
  readonly onChoose: () => void
  readonly onFill?: () => void
}
/** Un ripiano, o un modulo: prodotto, pezzi e quanti ce ne stanno. Senza un prodotto è un posto da riempire. */
function Shelf({ model, number, card: { product, label, units, holds, missing }, isBig, isWide, isChosen, onChoose, onFill }: ShelfProps) {
  const { thing, shelves: { words } } = useTexts(cards), language = useLanguage(), { count, filled } = format[language], isModule = isRack(model.id), place = placeName(model.id, number, language)
  if (!product) {
    return (
      <li value={number} className="grid">
        <EmptySpot label={[thing.buttons.assign, place].filter(Boolean).join(', ')} chosen={isChosen && !(isModule && onFill)} onClick={onFill ?? onChoose} className={isBig ? 'h-22 low:h-16.5' : 'h-11.5 gap-1.5 rounded-xl px-1.5 text-base low:h-8.75'}>{thing.buttons.assign}</EmptySpot>
      </li>
    )
  }
  const name = nameOf(product)[language]
  // i pezzi di un altro prodotto restano dove sono, anche se il cartellino è già cambiato (ME-42, ME-50)
  const after = isModule || label === product ? null : label ? words.then({ product: label }) : words.thenNothing
  // un modulo assegnato è solo per il suo prodotto; se dentro c'è ancora quello di prima, lo sarà dopo (ME-39)
  const only = !isModule || label === null ? null : label === product ? words.only : words.onlyLater({ product: label })
  // chi legge ad alta voce sente tutto ciò che si vede: dov'è, quanti ce ne sono, se è finito, e che cosa verrà dopo
  const about = [name, place, filled(units, holds), missing && words.finished, after ?? only].filter(Boolean).join(', ')
  if (isBig) {
    return (
      <li value={number} className="grid">
        <ModuleTile
          picture={<Cutout model={product} />} name={name} units={units} holds={holds} chosen={isChosen} label={about} onClick={onChoose} className={only ? 'low:h-19' : 'low:h-16.5'}
          long={name.length + 2 * count(holds).length > ONE_LINE} amount={<><b className={cn(units === 0 && 'text-loss')}>{count(units)}</b> {words.outOf({ holds })}</>} only={only ?? undefined}
        />
      </li>
    )
  }
  return (
    <li value={number} className="grid">
      <TileButton
        chosen={isChosen} label={about} title={name} onClick={onChoose}
        className={cn('grid h-11.5 items-center low:h-8.75 gap-2.25 rounded-xl py-1 pr-2.75 pl-1.25 [--thick:4px]', isWide ? 'grid-cols-[44px_minmax(0,124px)_minmax(0,1fr)_auto]' : 'grid-cols-[44px_minmax(0,1fr)_auto]')}
      >
        <Picture tone={isChosen ? 'white' : 'plain'} className="h-full rounded-lg"><Cutout model={product} />{isChosen && <ChosenMark />}</Picture>
        {isWide && <ShortName>{name}</ShortName>}
        <FillBar value={units} of={holds} />
        <span className="font-normal"><b className={cn('strong', units === 0 && 'text-loss')}>{count(units)}</b>/{count(holds)}</span>
      </TileButton>
    </li>
  )
}
