'use client'

import { Minus, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { nameOf } from '@/catalog'
import type { CatalogId, Cents } from '@/shared/basics'
import { margin } from '@/shared/money'
import type { PriceItem, PricesPage } from '@/shared/pages/prices'
import { finance, format } from '@/text'
import { Miniature } from '../game/miniature'
import { ProductName } from '../game/names'
import { usePage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { useMemory } from '../memory'
import { Back, PageName } from '../parts/back'
import { Button, IconButton } from '../parts/button'
import { Table, type Column } from '../parts/table'
import { centsOf } from './written'

/** Di quanto cambiano il prezzo «−» e «+». */
const STEP: Cents = 10

/** Il prezzo che si sta scrivendo, uno alla volta. `sent`: quello già mandato alle regole, finché la pagina non lo riporta. */
interface Draft { readonly product: CatalogId; readonly written: string; readonly sent: Cents | null }

/** «Prezzi» (SC-82): una riga per prodotto. Il prezzo si scrive lì, e il margine di un pezzo cambia mentre si scrive. */
export function Prices() {
  const shop = useShop(), { controls, memory } = shop, page = usePage<PricesPage>(shop, { page: 'prices' }), language = useLanguage(), { buttons, words } = useTexts(finance).prices
  const [draft, setDraft] = useState<Draft | null>(null), [{ prices: sorting }, sort] = useMemory(memory, 'tables'), { fullMoney } = format[language]
  if (!page) return null
  // le regole l'hanno preso, e la pagina lo dice: da qui in poi vale quello della pagina
  if (draft && draft.sent !== null && page.items.some(({ product, price }) => product === draft.product && price === draft.sent)) setDraft(null)

  const of = ({ product }: PriceItem): Draft | null => (draft?.product === product ? draft : null)
  /** Il prezzo che vale, e quello che si legge nella casella: finché si scrive sono due (SC-188). */
  const valid = (item: PriceItem): Cents => of(item)?.sent ?? item.price
  const shown = (item: PriceItem): Cents => centsOf(of(item)?.written ?? '') ?? valid(item)
  const give = (item: PriceItem, price: Cents, place: DOMRect): void => {
    if (price === valid(item)) {
      // la stessa cifra di prima non è un comando. Una già mandata resta com'è, finché la pagina non la riporta
      if (of(item)?.sent === null) setDraft(null)
      return
    }
    setDraft({ product: item.product, written: fullMoney(price), sent: price })
    // rifiutato, torna quello di prima; ciò che intanto si scrive in un'altra riga resta
    controls.give({ do: 'price.set', product: item.product, price }, place, (done) => { if (!done) setDraft((now) => (now?.product === item.product && now.sent === price ? null : now)) })
  }
  // si ordina con i prezzi che valgono: mentre si scrive le righe stanno ferme
  const columns: readonly Column<PriceItem>[] = [
    { id: 'product', title: words.product, order: ({ product }) => nameOf(product)[language], cell: ({ product }) => <span className="flex items-center gap-2.5 font-semibold"><Miniature model={product} className="size-8 rounded-lg" /><ProductName product={product} /></span> },
    { id: 'cost', title: words.cost, order: ({ cost }) => cost, cell: ({ cost }) => <span className="font-normal">{fullMoney(cost)}</span> },
    { id: 'advised', title: words.advised, order: ({ advised }) => advised, cell: (item) => <Advised item={item} differs={valid(item) !== item.advised} name={buttons.advised} onBack={(place) => give(item, item.advised, place)} /> },
    { id: 'price', title: words.price, order: ({ price }) => price, cell: (item) => <PriceField product={item.product} price={valid(item)} written={of(item)?.written ?? null} onWrite={(written) => setDraft(written === null ? null : { product: item.product, written, sent: null })} onGive={(price, place) => give(item, price, place)} /> },
    { id: 'margin', title: words.margin, order: ({ price, cost }) => margin(price, cost), cell: (item) => fullMoney(margin(shown(item), item.cost)) },
  ]
  return (
    <PageName value={words.title}>
      <div className="flex h-full flex-col gap-between p-around">
        <Back className="self-start" />
        <Table label={words.title} columns={columns} rows={page.items} idOf={({ product }) => product} sorting={sorting} onSort={(next) => sort({ prices: next })} point={memory.point('prices')} />
      </div>
    </PageName>
  )
}

/** Il consigliato. Il pulsante che ci torna c'è solo se il prezzo è un altro (SC-82), e sta alla sua sinistra: le cifre restano in colonna. */
function Advised({ item: { advised }, differs, name, onBack }: { readonly item: PriceItem; readonly differs: boolean; readonly name: string; readonly onBack: (place: DOMRect) => void }) {
  const box = useRef<HTMLSpanElement>(null), { fullMoney } = format[useLanguage()]
  return (
    <span ref={box} className="inline-flex items-center gap-3 font-normal">
      {differs && <Button tone="quiet" size="small" onClick={() => { if (box.current) onBack(box.current.getBoundingClientRect()) }}>{name}</Button>}
      {fullMoney(advised)}
    </span>
  )
}

interface PriceFieldProps {
  readonly product: CatalogId
  readonly price: Cents
  /** Ciò che si sta scrivendo; `null` se non si scrive. */
  readonly written: string | null
  readonly onWrite: (written: string | null) => void
  readonly onGive: (price: Cents, place: DOMRect) => void
}

/**
 * La casella di un prezzo (SC-188). Scritto con la tastiera vale con Invio o uscendo dalla casella, ed Esc rimette quello di prima; con «−» e
 * «+» vale subito. *Perché: scrivendo 1,60 il prezzo passerebbe un attimo per 1 €, e chi prende il pezzo in quel momento pagherebbe quello.*
 */
function PriceField({ product, price, written, onWrite, onGive }: PriceFieldProps) {
  const box = useRef<HTMLInputElement>(null), { words } = useTexts(finance).prices, { fullMoney } = format[useLanguage()]
  const give = (wanted: Cents): void => { if (box.current) onGive(wanted, box.current.getBoundingClientRect()) }
  return (
    <span className="inline-flex items-center gap-1">
      <IconButton icon={Minus} label={words.less({ product })} onClick={() => give(Math.max(1, price - STEP))} />
      <input
        ref={box}
        aria-label={words.priceOf({ product })}
        inputMode="decimal"
        autoComplete="off"
        value={written ?? fullMoney(price)}
        // chi entra nella casella riscrive tutto il prezzo, non una cifra
        onFocus={(event) => { if (written === null) event.currentTarget.select() }}
        onChange={(event) => onWrite(event.target.value)}
        onBlur={(event) => {
          // passando a un'altra finestra la casella resta quella: ciò che si sta scrivendo aspetta
          if (written === null || document.activeElement === event.currentTarget) return
          const wanted = centsOf(written)
          // ciò che non è un prezzo non cambia niente
          if (wanted === null) onWrite(null)
          else give(wanted)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
          else if (event.key === 'Escape' && written !== null) onWrite(null)
          else return
          // il tasto l'ha usato la casella: con il primo Esc il tablet resta aperto
          event.preventDefault()
        }}
        className="h-9 w-24 rounded-lg border border-input bg-card px-2 text-right font-semibold tabular-nums"
      />
      <IconButton icon={Plus} label={words.more({ product })} onClick={() => give(price + STEP)} />
    </span>
  )
}
