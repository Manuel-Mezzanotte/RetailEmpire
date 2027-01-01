'use client'

import { Ban, ChevronDown, ChevronRight, Truck } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { AssignPage, Suitable } from '@/shared/pages/assign'
import type { Rack } from '@/shared/pages/stockroom'
import { cards, format, sayReason } from '@/text'
import { Cutout, Miniature } from '../game/miniature'
import { useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { Icon } from '../parts/icon'
import { ProductTile } from '../parts/product-tiles'
import { Scroller } from '../parts/scroller'
import { Tile, TileButton } from '../parts/tile'
import { useChosenName } from './chosen-name'

interface AssignListProps {
  readonly page: AssignPage
  /** L'arredo da cui si viene: dice di che cosa si parla, «Burro, terzo ripiano a destra». */
  readonly from: Pick<Rack, 'model' | 'shelves'>
  /** Un prodotto è stato scelto: si torna alla scheda. */
  readonly onDone: () => void
}

/** «Che cosa ci metti?»: l'elenco prende il posto della scheda (SC-61). Vale appena si sceglie, senza conferma (SC-06). */
export function AssignList({ page, from, onDone }: AssignListProps) {
  const { controls } = useShop(), language = useLanguage(), about = useChosenName(from, page.shelves), { shelves: { words: { noProduct } }, assign: { words } } = useTexts(cards), id = useId(), box = useRef<HTMLDivElement>(null), { free } = page.can
  // chi legge ad alta voce sente di che cosa si parla, e Tab parte da qui
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  const give = (product: CatalogId | null): void => {
    // il rifiuto si legge sopra ciò che si è cliccato; la scheda torna quando le regole hanno risposto: è già quella nuova
    const at = document.querySelector(`[data-product="${product ?? ''}"]`)
    if (at) controls.give({ do: 'shelf.assign', furniture: page.id, shelves: page.shelves, product }, at.getBoundingClientRect(), (done) => { if (done) onDone() })
  }
  return (
    <div ref={box} role="group" aria-labelledby={id} tabIndex={-1} className="-mb-1 flex flex-col gap-3 outline-none low:gap-2.25">
      <div className="pl-1.5">
        {/* con un ripiano solo non c'è niente da distinguere */}
        {from.shelves.length > 1 && <p className="pb-1 leading-tight text-muted-foreground">{about}</p>}
        <h3 id={id} className="strong text-[23px] leading-none">{words.question}</h3>
      </div>
      {/* scorre solo l'elenco: in una finestra bassa si accorcia lui, se no la scheda intorno scorrerebbe anche lei e il fondo non si vedrebbe */}
      <div className="flex h-[min(418px,calc(100vh-286px))] low:h-[min(418px,calc(100vh-268px))]">
        <Scroller>
          <ul className="grid grid-cols-3 gap-x-3.25 gap-y-3.5">
            {page.choices.map((choice) => <Choice key={choice.product} choice={choice} isNow={choice.product === page.label} onClick={() => give(choice.product)} />)}
          </ul>
          {free?.code !== 'impossible' && (
            <div data-product="" className="mt-4.5 grid">
              <TileButton why={free && sayReason(free, language)} onClick={() => give(null)} className="flex h-10.5 items-center justify-center gap-2 rounded-[14px] px-3"><Icon of={Ban} size={18} /><span>{noProduct}</span></TileButton>
            </div>
          )}
          <Unfit page={page} />
        </Scroller>
      </div>
    </div>
  )
}

interface ChoiceProps {
  readonly choice: Suitable
  readonly isNow: boolean
  readonly onClick: () => void
}
/**
 * Un prodotto che ci può stare, con quanti pezzi. Se il negozio ne ha già, o ne arrivano, e non hanno un ripiano, dice quanti sono. È sempre una
 * riga sola: trovato un ripiano a un prodotto, le tessere sotto restano dove sono.
 */
function Choice({ choice: { product, waiting, arriving, holds }, isNow, onClick }: ChoiceProps) {
  const { words } = useTexts(cards).assign, language = useLanguage(), { count } = format[language], name = nameOf(product)[language]
  const upTo = words.upTo({ holds }), homeless = waiting + arriving > 0 ? words.waiting({ units: waiting, arriving }) : null
  const note: ReactNode = waiting && arriving ? <span className="flex items-center justify-center gap-1">{words.have({ units: waiting })}<Truck size={17} aria-hidden />{count(arriving)}</span> : homeless ?? upTo
  return <li data-product={product} className="grid"><ProductTile picture={<Cutout model={product} />} name={name} note={note} chosen={isNow} label={[name, upTo, homeless].filter(Boolean).join(', ')} onClick={onClick} /></li>
}

/** Ciò che lì non può stare, ognuno con il suo motivo: chiuso, finché non lo si vuole sapere. */
function Unfit({ page: { unfit } }: Pick<AssignListProps, 'page'>) {
  const { words } = useTexts(cards).assign, language = useLanguage(), [isOpen, setOpen] = useState(false)
  if (!unfit.length) return null
  return (
    <div className="mt-4.5 flex flex-col gap-3">
      <button
        type="button" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}
        className="flex min-h-8 cursor-pointer items-center gap-1 self-start rounded-lg pr-3 pl-1 font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <Icon of={isOpen ? ChevronDown : ChevronRight} />{words.unfit}
      </button>
      {isOpen && (
        <ul className="flex flex-col gap-2.25">
          {unfit.map(({ product, why }) => (
            <li key={product}>
              <Tile className="flex items-center gap-3 p-1.75 pr-3 leading-tight">
                <Miniature model={product} className="h-13.5 w-18 shrink-0" />
                <div><b className="strong">{nameOf(product)[language]}</b>{why.code !== 'impossible' && <span className="block text-muted-foreground">{sayReason(why, language)}</span>}</div>
              </Tile>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
