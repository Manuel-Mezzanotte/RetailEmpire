'use client'

import { cn } from 'cn'
import { ChevronRight, LocateFixed, X } from 'lucide-react'
import { useState } from 'react'
import type { AccountPage, Cause } from '@/shared/pages/account'
import type { OwnerSaying } from '@/shared/pages/saying'
import { finance, format, type Language } from '@/text'
import { placeName } from '../cards/chosen-name'
import { Cutout } from '../game/miniature'
import { ProductName } from '../game/names'
import { useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { goalOf } from '../notices/goal'
import { usePageName } from '../parts/back'
import { Button, leaveAfterClick } from '../parts/button'
import { Icon } from '../parts/icon'
import { Picture, Shelf } from '../parts/picture'
import { Tile } from '../parts/tile'

/** Quanti motivi stanno accanto alle vendite perse. Gli altri, più rari, sono sotto. */
export const SHOWN_CAUSES = 3
/** I colori delle parti della barra, dal motivo che costa di più. */
const PARTS = ['#8a72dc', '#a996e8', '#c6b9f2']

/** Chi è uscito senza comprare (CL-98): quanto valeva la sua spesa, e perché. */
export function LostSales({ page: { causes, closing } }: { readonly page: AccountPage }) {
  const { words } = useTexts(finance).account, { fullMoney } = format[useLanguage()], lost = causes.map((cause) => cause.lost ?? 0), all = lost.reduce((sum, one) => sum + one, 0)
  // se di nessuno si sa quanto valeva la spesa, la cifra non c'è: zero sarebbe falso
  const isKnown = causes.length === 0 || causes.some((cause) => cause.lost !== null)
  return (
    <section aria-label={words.lostSales} className="grid grid-cols-[.8fr_minmax(0,3fr)] gap-3.5 low:grid-cols-[.72fr_minmax(0,3fr)] low:gap-2.5 narrow:grid-cols-[.72fr_minmax(0,3fr)] narrow:gap-2.5">
      <Tile money={all > 0 ? 'missed' : undefined} className="flex flex-col px-4 pt-3 pb-3.75 low:px-3 low:pt-2 low:pb-2.75 narrow:px-3 narrow:pt-2 narrow:pb-2.75">
        <h3 className="text-[19px] leading-tight font-semibold low:text-[17px] narrow:text-[17px]">{words.lostSales}</h3>
        {isKnown && <b className={cn('strong text-[38px] leading-[1.1] tracking-[-0.03em] whitespace-nowrap low:text-[28px] narrow:text-[28px]', all > 0 ? 'text-missed' : 'text-muted-foreground')}>{fullMoney(all)}</b>}
        {/* chi esce perché si chiude non ha un motivo da sistemare (CL-134) */}
        {closing > 0 && <p className="leading-tight text-balance text-muted-foreground">{words.closing({ customers: closing })}</p>}
        {all > 0 && (
          <div aria-hidden className="mt-auto flex h-5 shrink-0 gap-0.75 low:h-3.5 narrow:h-3.5">
            {lost.map((one, i) => one > 0 && <i key={nameOfCause(causes[i])} className="min-w-1.5 rounded-md" style={{ flexGrow: one, background: PARTS[Math.min(i, PARTS.length - 1)] }} />)}
          </div>
        )}
      </Tile>
      {causes.length === 0 ? <p className="grid place-items-center text-lg text-muted-foreground">{words.noLost}</p> : <Causes causes={causes.slice(0, SHOWN_CAUSES)} className="h-full" />}
    </section>
  )
}
/** I motivi che non ci stavano, uguali agli altri. */
export const MoreCauses = ({ causes }: Pick<AccountPage, 'causes'>) => <Causes causes={causes} className="mt-4 mb-2 auto-rows-[172px] low:mt-2.75 low:auto-rows-[136px] narrow:mt-2.75 narrow:auto-rows-[136px]" />

/** I prezzi troppo alti sono un motivo solo; di ciò che mancava ce n'è uno per prodotto. */
const nameOfCause = (one: Cause): string => (one.cause === 'price' ? one.cause : `${one.cause} ${one.product}`)
/** Tre per fila. Quello che si è aperto prende il posto degli altri della sua fila: niente si sposta. */
function Causes({ causes, className }: Pick<AccountPage, 'causes'> & { readonly className: string }) {
  const [open, setOpen] = useState<string | null>(null), at = causes.findIndex((cause) => nameOfCause(cause) === open), row = at < 0 ? -1 : Math.floor(at / SHOWN_CAUSES)
  return (
    <ul className={cn('grid grid-cols-3 gap-3.5 low:gap-2.5 narrow:gap-2.5', className)}>
      {causes.map((cause, i) => (i === at || Math.floor(i / SHOWN_CAUSES) !== row) && <Why key={nameOfCause(cause)} cause={cause} isOpen={i === at} onOpen={(isOpen) => setOpen(isOpen ? nameOfCause(cause) : null)} />)}
    </ul>
  )
}

interface WhyProps {
  readonly cause: Cause
  readonly isOpen: boolean
  readonly onOpen: (isOpen: boolean) => void
}
/** Un motivo: il prodotto sul suo scaffale, o un cartellino per i prezzi troppo alti (CL-98), e accanto quanto valevano le spese perse e quanti clienti. Cliccandolo si apre la fotografia dell'ultimo caso (CL-99), se c'è ancora. */
function Why({ cause: one, isOpen, onOpen }: WhyProps) {
  const { controls } = useShop(), { buttons, words } = useTexts(finance).account, language = useLanguage(), from = usePageName(), { customers, lost, moment, goTo } = one, goal = goalOf(goTo)
  return (
    <li data-money="missed" className={cn('tile relative grid min-h-0 gap-3.5 p-2 low:gap-2.5 low:p-1.5 narrow:gap-2.5 narrow:p-1.5', isOpen ? 'col-span-3 grid-cols-[148px_190px_minmax(0,1fr)] low:grid-cols-[92px_160px_minmax(0,1fr)] narrow:grid-cols-[92px_160px_minmax(0,1fr)]' : 'grid-cols-[148px_minmax(0,1fr)] low:grid-cols-[92px_minmax(0,1fr)] narrow:grid-cols-[92px_minmax(0,1fr)]')}>
      {/* tutta la tessera si preme; il nome e «Portami lì», che stanno sopra, restano da premere per conto loro */}
      {moment !== null && (
        <button
          type="button" aria-expanded={isOpen} aria-label={one.cause === 'missing' ? words.lastMissing(one) : words.lastPrice}
          className="absolute inset-0 cursor-pointer rounded-[inherit] transition-colors hover:bg-missed/6"
          onClick={(event) => {
            leaveAfterClick(event)
            onOpen(!isOpen)
          }}
        />
      )}
      <Picture tone="missed" className="pointer-events-none h-full">
        {one.cause === 'missing' ? (
          <>
            <Shelf />
            {/* poggia sul bianco del ripiano, larga o alta che sia l'immagine */}
            <span className="absolute inset-x-1.5 top-2 bottom-6 flex justify-center low:top-1 narrow:top-1"><Cutout model={one.product} className="h-full max-w-full bg-bottom" /></span>
          </>
        ) : <b aria-hidden className="strong rounded-[14px] bg-[#ef6a72] px-5 py-1.5 text-[44px] leading-none text-white shadow-[0_5px_0_#b8323d] low:px-4 low:text-[30px] narrow:px-4 narrow:text-[30px]">€</b>}
      </Picture>
      <div className="pointer-events-none relative flex min-w-0 flex-col justify-center gap-1.25 leading-tight low:gap-0.75 narrow:gap-0.75">
        {one.cause === 'missing' ? <ProductName product={one.product} className="strong pointer-events-auto self-start text-xl leading-tight low:text-lg narrow:text-lg" /> : <b className="strong text-xl leading-tight low:text-lg narrow:text-lg">{words.price}</b>}
        {/* accanto al nome, e non sulla mensola: lì sembrerebbe il prezzo del prodotto */}
        {lost !== null && <b className="strong text-[22px] leading-none tracking-[-0.02em] whitespace-nowrap text-missed low:text-lg low:leading-none narrow:text-lg narrow:leading-none">{format[language].fullMoney(lost)}</b>}
        <p className="flex items-center gap-1 text-muted-foreground">
          <span>{one.cause === 'missing' && <>{words.missing}<br /></>}{words.customerCount({ customers })}</span>
          {moment !== null && <span className="ml-auto"><Icon of={isOpen ? X : ChevronRight} size={20} bold /></span>}
        </p>
        {goal && <span className="pointer-events-auto mt-1 grid low:mt-0 narrow:mt-0"><Button size="small" icon={LocateFixed} onClick={() => controls.go(goal, from)}>{buttons.goThere}</Button></span>}
      </div>
      {isOpen && <Moment of={one} />}
    </li>
  )
}

/** Che cosa stavi facendo, al passato. TypeScript non può legare da sé il codice ai suoi dati: li tiene insieme il tipo di `then`. */
function sayOwner(then: OwnerSaying, language: Language): string {
  const text = finance[language].moment.owner.words[then.code] as string | ((data: OwnerSaying) => string)
  return typeof text === 'string' ? text : text(then)
}
/** Com'era il negozio quando se n'è accorto. Gli arredi sono solo nominati: da allora possono essere stati venduti, e dove si va lo dice «Portami lì». */
function Moment({ of: one }: { readonly of: Cause }) {
  const { words } = useTexts(finance).moment, language = useLanguage()
  if (one.moment === null) return null
  const said = one.cause === 'price' ? [words.price(one.moment)] : [
    one.moment.shelf ? words.shelf({ furniture: one.moment.shelf.furniture, place: placeName(one.moment.shelf.furniture.model, one.moment.shelf.shelf, language) }) : words.noShelf,
    words.goods(one.moment),
    sayOwner(one.moment.owner, language),
  ]
  return (
    <div className="pointer-events-none relative self-center border-l-2 border-missed-edge/40 pl-5 text-lg leading-snug low:text-base narrow:text-base">
      <p className="text-muted-foreground">{words.last(one.moment)}</p>
      {/* un cliente solo, già uscito: di lui il prodotto si può dire (decisione 73) */}
      {one.cause === 'price' && <ProductName product={one.moment.product} className="strong pointer-events-auto" />}
      {said.map((sentence) => <p key={sentence}>{sentence}</p>)}
    </div>
  )
}
