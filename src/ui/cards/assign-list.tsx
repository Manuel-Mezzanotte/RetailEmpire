'use client'

import { Check, ChevronDown, ChevronRight } from 'lucide-react'
import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import { nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { AssignPage, Suitable } from '@/shared/pages/assign'
import type { Rack } from '@/shared/pages/stockroom'
import { cards, format, sayReason } from '@/text'
import { useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { leaveAfterClick } from '../parts/button'
import { Icon } from '../parts/icon'
import { useChosenName } from './chosen-name'
import { isRack } from './layout'

interface AssignListProps {
  readonly page: AssignPage
  /** L'arredo da cui si viene: dice di che cosa si parla, «Burro, terzo ripiano a destra». */
  readonly from: Pick<Rack, 'model' | 'shelves'>
  /** Un prodotto è stato scelto: si torna alla scheda. */
  readonly onDone: () => void
}

/** «Assegna prodotto»: l'elenco prende il posto della scheda (SC-61). Vale appena si sceglie, senza conferma (SC-06). */
export function AssignList({ page, from, onDone }: AssignListProps) {
  const { controls } = useShop(), about = useChosenName(from, page.shelves), { thing, shelves: { words: { noProduct } }, assign: { words } } = useTexts(cards), id = useId(), box = useRef<HTMLDivElement>(null)
  // chi legge ad alta voce sente di che cosa si parla, e Tab parte da qui
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  const give = (product: CatalogId | null) => (event: MouseEvent<HTMLElement>): void => {
    leaveAfterClick(event)
    // la scheda torna quando le regole hanno risposto: è già quella nuova
    controls.give({ do: 'shelf.assign', furniture: page.id, shelves: page.shelves, product }, event.currentTarget.getBoundingClientRect(), (done) => { if (done) onDone() })
  }
  return (
    <div ref={box} role="group" aria-labelledby={id} tabIndex={-1} className="flex flex-col gap-3 outline-none">
      <div>
        <h3 id={id} className="font-semibold">{thing.buttons.assign}</h3>
        {/* con un ripiano solo non c'è niente da distinguere */}
        {from.shelves.length > 1 && <p className="text-sm text-muted-foreground">{about}</p>}
      </div>
      <div>
        <p className="px-3 pb-1 text-right text-sm text-muted-foreground">{words.holds}</p>
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {page.choices.map((choice) => <Choice key={choice.product} choice={choice} isNow={choice.product === page.label} onClick={give(choice.product)} />)}
        </ul>
      </div>
      {/* un modulo si libera dalla scheda, con il suo pulsante */}
      {!isRack(page.model) && page.can.free?.code !== 'impossible' && (
        <button type="button" onClick={give(null)} className="min-h-10 cursor-pointer rounded-xl border border-border bg-card px-3 py-1.5 text-left transition-colors hover:bg-accent">{noProduct}</button>
      )}
      <Unfit page={page} />
    </div>
  )
}

interface ChoiceProps {
  readonly choice: Suitable
  readonly isNow: boolean
  readonly onClick: (event: MouseEvent<HTMLElement>) => void
}
/** Un prodotto che ci può stare, con quanti pezzi. Se il negozio ne ha già, o ne arrivano, e non hanno un ripiano, dice quanti sono. La riga è alta uguale con e senza: trovato un ripiano a un prodotto, quelli sotto restano dove sono. */
function Choice({ choice: { product, waiting, arriving, holds }, isNow, onClick }: ChoiceProps) {
  const { words } = useTexts(cards).assign, language = useLanguage()
  return (
    <li>
      <button type="button" aria-current={isNow || undefined} onClick={onClick} className="flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 py-0.5 text-left transition-colors hover:bg-accent aria-current:bg-accent">
        <span className="min-w-0 flex-1 leading-5">
          {nameOf(product)[language]}
          {waiting + arriving > 0 && <span className="block text-sm/5 text-muted-foreground">{words.waiting({ units: waiting, arriving })}</span>}
        </span>
        {isNow && <span className="text-primary"><Icon of={Check} /></span>}
        <span className="font-semibold tabular-nums">{format[language].count(holds)}</span>
      </button>
    </li>
  )
}

/** Ciò che lì non può stare, ognuno con il suo motivo: chiuso, finché non lo si vuole sapere. */
function Unfit({ page: { unfit } }: Pick<AssignListProps, 'page'>) {
  const { words } = useTexts(cards).assign, language = useLanguage(), [isOpen, setOpen] = useState(false)
  if (!unfit.length) return null
  return (
    <div>
      <button
        type="button" aria-expanded={isOpen}
        className="flex min-h-8 cursor-pointer items-center gap-1 rounded-lg pr-3 pl-1 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent"
        onClick={(event) => {
          leaveAfterClick(event)
          setOpen(!isOpen)
        }}
      >
        <Icon of={isOpen ? ChevronDown : ChevronRight} />{words.unfit}
      </button>
      {isOpen && (
        <ul className="mt-1 flex flex-col gap-1.5 px-3">
          {unfit.map(({ product, why }) => (
            <li key={product}>
              {nameOf(product)[language]}
              {why.code !== 'impossible' && <span className="block text-sm text-muted-foreground">{sayReason(why, language)}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
