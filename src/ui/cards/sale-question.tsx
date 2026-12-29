'use client'

import { ArrowRight, Tag } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import type { CatalogId, Cents } from '@/shared/basics'
import type { SaleGoods, SalePage } from '@/shared/pages/sale'
import { cards, parts } from '@/text'
import { CommandButton } from '../game/command-button'
import { Miniature } from '../game/miniature'
import { ProductName } from '../game/names'
import { useTexts } from '../language'
import { Amount } from '../parts/amount'
import { Button } from '../parts/button'
import { Photo, Picture } from '../parts/picture'
import { Tile } from '../parts/tile'
import { isRack } from './layout'
import { QUIET_NAME } from './linked'
import { Why } from './why'

/** La domanda di «Vendi», al posto della scheda (SC-62): quanto torna, dove va la merce, chi resta senza un posto (CO-71). `paid`: quanto era costato. */
export function SaleQuestion({ page: { model, value, goods, withoutShelf, last }, paid }: { readonly page: SalePage; readonly paid?: Cents }) {
  const { words } = useTexts(cards).sale, id = useId(), box = useRef<HTMLDivElement>(null)
  // chi legge ad alta voce sente la domanda, e Tab parte da qui
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  // una tessera per prodotto: anche quelli finiti, se perdono il loro posto
  const products = [...new Set([...goods.map(({ product }) => product), ...withoutShelf])], isOne = products.length === 1
  return (
    <div ref={box} role="group" aria-labelledby={id} tabIndex={-1} className="card-tiles outline-none">
      <h3 id={id} className="sr-only">{words.question}</h3>
      <Returned model={model} value={value} paid={paid} />
      {last && <Tile className="px-3.5 pt-2.5 pb-3 leading-tight font-semibold text-warning">{last === 'checkout' ? words.lastCheckout : words.lastShelf}</Tile>}
      {products.map((product) => {
        const line = { product, goods: goods.find((one) => one.product === product), without: !withoutShelf.includes(product) ? null : isRack(model) ? words.withoutModule : words.withoutShelf }
        return isOne ? <Going key={product} {...line} /> : <Line key={product} {...line} />
      })}
    </div>
  )
}

/** Quanto torna di ciò che si vende o si demolisce: «Ti tornano +45,00 €». Di ciò che c'era dall'inizio non torna niente (CO-35, CO-70). */
export function Returned({ model, value, paid }: { readonly model: CatalogId; readonly value: Cents; readonly paid?: Cents }) {
  const { sale, thing } = useTexts(cards)
  return (
    <Tile money={value > 0 ? 'gain' : undefined} className="grid grid-cols-[132px_minmax(0,1fr)] items-center gap-4.5 p-2.25">
      <Miniature model={model} className="h-37.5" />
      <div>
        {value > 0
          ? <><b className="strong text-[19px]">{sale.words.back}</b><Amount cents={value} className="block text-[52px] leading-[1.05] tracking-[-0.04em]" /></>
          : <b className="strong block pb-1 text-[21px] leading-[1.15]">{sale.words.nothing}</b>}
        {!!paid && <span className="text-muted-foreground">{thing.words.paid({ paid })}</span>}
      </div>
    </Tile>
  )
}

interface GoingProps {
  readonly product: CatalogId
  /** Quanti pezzi ne vanno via, e dove; niente se non ne ha più. */
  readonly goods?: SaleGoods
  /** «resta senza un ripiano», se è così. */
  readonly without: string | null
}
/** Un prodotto solo: lo si vede andare in magazzino, o allo scarico se là non c'è posto (CO-72). */
function Going({ product, goods: { stockroom, dock } = { product, stockroom: 0, dock: 0 }, without }: GoingProps) {
  const { sale: { words }, goods } = useTexts(cards), units = stockroom + dock
  if (units === 0 || (stockroom > 0 && dock > 0)) return <Line product={product} goods={{ product, stockroom, dock }} without={without} isWide />
  return (
    <Tile className="grid grid-cols-[96px_30px_118px_minmax(0,1fr)] items-center gap-2 p-2.25">
      <Miniature model={product} className="h-21" />
      <ArrowRight size={28} strokeWidth={3} className="text-muted-foreground" aria-hidden />
      <Picture className="h-21"><Photo of={stockroom > 0 ? 'stockroom' : 'crates'} /></Picture>
      <div className="pl-2 leading-[1.2] font-semibold">
        <b className="strong block text-xl leading-[1.2]">{goods.words.units({ units })}</b>
        {stockroom > 0 ? words.goToStockroom({ units }) : words.goToDock({ units })}
        {without && <span className="block text-warning">{without}</span>}
      </div>
    </Tile>
  )
}

/** Un prodotto fra tanti: quanti pezzi vanno in magazzino e quanti allo scarico, e se resta senza un posto suo. */
function Line({ product, goods, without, isWide = false }: GoingProps & { readonly isWide?: boolean }) {
  const { words } = useTexts(cards).sale
  return (
    <Tile className={isWide ? 'flex items-center gap-3.25 p-2.25' : 'col-span-3 flex items-center gap-2.75 p-1.75 pr-2'}>
      <Miniature model={product} className={isWide ? 'h-21 w-24 shrink-0' : 'h-14.5 w-15 shrink-0'} />
      <div className="min-w-0 leading-[1.15] font-semibold">
        <ProductName product={product} className={`strong ${QUIET_NAME}`} />
        {!!goods?.stockroom && <span className="block font-normal text-muted-foreground">{words.toStockroom({ units: goods.stockroom })}</span>}
        {!!goods?.dock && <span className="block font-normal text-muted-foreground">{words.toDock({ units: goods.dock })}</span>}
        {without && <span className="block text-warning">{without}</span>}
      </div>
    </Tile>
  )
}

/** «Annulla» e il pulsante che dice l'azione, con la cifra che si incassa (SC-05). Se intanto non si può più, sotto si legge perché (SC-07). */
export function SaleChoices({ page: { id, value, can }, onCancel }: { readonly page: SalePage; readonly onCancel: () => void }) {
  const { buttons } = useTexts(cards).sale, { cancel } = useTexts(parts).buttons, reason = useId()
  return (
    <div className="flex flex-col gap-3 pb-1.5">
      <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-2.5 *:grid">
        <Button size="large" onClick={onCancel} className="h-14.5 px-3">{cancel}</Button>
        <CommandButton main wide icon={Tag} className="h-14.5 px-3" command={{ do: 'furniture.sell', furniture: id, value }} can={can.sell} whyIn={reason}>{buttons.sellFor({ value })}</CommandButton>
      </div>
      {can.sell && <p id={reason} className="px-1.5 text-right leading-tight text-balance text-muted-foreground"><Why>{can.sell}</Why></p>}
    </div>
  )
}
