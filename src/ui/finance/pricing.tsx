'use client'

// Cambiare un prezzo (SC-82, SC-188): lo stesso in «Prezzi» e nella pagina di un prodotto (SC-84).
import { Minus, Plus } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { CatalogId, Cents } from '@/shared/basics'
import type { PriceTag } from '@/shared/pages/prices'
import { finance, format } from '@/text'
import { useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { Button, IconButton } from '../parts/button'
import { centsOf, less, more } from './written'

/** Il prezzo che si sta scrivendo, uno alla volta. `sent`: quello già mandato alle regole, finché la pagina non lo riporta. */
interface Draft { readonly product: CatalogId; readonly written: string; readonly sent: Cents | null }
export interface Priced extends PriceTag { readonly product: CatalogId }

export interface Pricing {
  /** Ciò che si sta scrivendo nella casella di questo prodotto; `null` se non si scrive. */
  readonly written: (item: Priced) => string | null
  /** Il prezzo che vale, e quello che si legge nella casella: finché si scrive sono due (SC-188). */
  readonly valid: (item: Priced) => Cents
  readonly shown: (item: Priced) => Cents
  readonly write: (item: Priced, written: string | null) => void
  /** Lo dà alle regole. `place`: sopra che cosa si legge il motivo, se lo rifiutano. */
  readonly give: (item: Priced, price: Cents, place: DOMRect) => void
}
export function usePricing(items: readonly Priced[]): Pricing {
  const { controls } = useShop(), [draft, setDraft] = useState<Draft | null>(null), { fullMoney } = format[useLanguage()]
  // le regole l'hanno preso, e la pagina lo dice: da qui in poi vale quello della pagina
  if (draft && draft.sent !== null && items.some(({ product, price }) => product === draft.product && price === draft.sent)) setDraft(null)

  const of = ({ product }: Priced): Draft | null => (draft?.product === product ? draft : null), valid = (item: Priced): Cents => of(item)?.sent ?? item.price
  return {
    valid,
    written: (item) => of(item)?.written ?? null,
    shown: (item) => centsOf(of(item)?.written ?? '') ?? valid(item),
    write: ({ product }, written) => setDraft(written === null ? null : { product, written, sent: null }),
    give(item, price, place) {
      if (price === valid(item)) {
        // la stessa cifra di prima non è un comando. Una già mandata resta com'è, finché la pagina non la riporta
        if (of(item)?.sent === null) setDraft(null)
        return
      }
      setDraft({ product: item.product, written: fullMoney(price), sent: price })
      // rifiutato, torna quello di prima; ciò che intanto si scrive in un'altra riga resta
      controls.give({ do: 'price.set', product: item.product, price }, place, (done) => { if (!done) setDraft((now) => (now?.product === item.product && now.sent === price ? null : now)) })
    },
  }
}

/** Il consigliato. Il pulsante che ci torna c'è solo se il prezzo è un altro (SC-82), e sta alla sua sinistra: le cifre restano in colonna. */
export function Advised({ item, pricing: { valid, give } }: { readonly item: Priced; readonly pricing: Pricing }) {
  const box = useRef<HTMLSpanElement>(null), { fullMoney } = format[useLanguage()], { buttons } = useTexts(finance).prices, { advised } = item
  return (
    <span ref={box} className="inline-flex items-center gap-3 font-normal">
      {valid(item) !== advised && <Button tone="quiet" size="small" onClick={() => { if (box.current) give(item, advised, box.current.getBoundingClientRect()) }}>{buttons.advised}</Button>}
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
  /** La riga in cui si è arrivati (SC-161): la casella è già scelta, pronta per scriverci. `onFound` lo dice, e succede una volta sola. */
  readonly found?: boolean
  readonly onFound?: () => void
}

/**
 * La casella di un prezzo (SC-188). Scritto con la tastiera vale con Invio o uscendo dalla casella, ed Esc rimette quello di prima; con «−» e
 * «+» vale subito. *Perché: scrivendo 1,60 il prezzo passerebbe un attimo per 1 €, e chi prende il pezzo in quel momento pagherebbe quello.*
 */
export function PriceField({ product, price, written, onWrite, onGive, found = false, onFound }: PriceFieldProps) {
  const box = useRef<HTMLInputElement>(null), { words } = useTexts(finance).prices, { fullMoney } = format[useLanguage()]
  const foundIt = useEffectEvent(() => onFound?.())
  useEffect(() => {
    if (!found) return
    box.current?.scrollIntoView({ block: 'center' })
    box.current?.focus({ preventScroll: true })
    foundIt()
  }, [found])
  const give = (wanted: Cents): void => { if (box.current) onGive(wanted, box.current.getBoundingClientRect()) }
  return (
    <span className="inline-flex items-center gap-1">
      <IconButton icon={Minus} label={words.less({ product })} onClick={() => give(less(price))} />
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
      <IconButton icon={Plus} label={words.more({ product })} onClick={() => give(more(price))} />
    </span>
  )
}
