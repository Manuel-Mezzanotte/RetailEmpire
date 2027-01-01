'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getFurniture } from '@/catalog'
import type { Id } from '@/shared/basics'
import type { AssignPage } from '@/shared/pages/assign'
import type { DockPage } from '@/shared/pages/dock'
import type { FurniturePage, ThingPage } from '@/shared/pages/furniture'
import type { ParcelPage } from '@/shared/pages/parcel'
import type { ProductPage } from '@/shared/pages/product'
import type { SalePage } from '@/shared/pages/sale'
import { cards, furnitureName, sayCard } from '@/text'
import type { Open } from '../game/controls'
import { Miniature } from '../game/miniature'
import { useControls, useLastPage, usePage, useShop } from '../game/shop'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { Tile } from '../parts/tile'
import { Actions, move } from './actions'
import { AssignList } from './assign-list'
import { CheckoutActions, isSaidIn, useCheckoutButtons } from './checkout-actions'
import { CheckoutFacts } from './checkout-facts'
import { SellFoot } from './foot'
import { Bottom, Frame, useGone } from './frame'
import { chosenBy, isRack } from './layout'
import { OnIt, OwnerButton } from './main-button'
import { OneShelf } from './one-shelf'
import { SaleChoices, SaleQuestion } from './sale-question'
import { ShelfActions } from './shelf-actions'
import { Shelves } from './shelves'

/** Che cosa può prendere il posto della scheda (SC-05): «Che cosa ci metti?» (SC-61), o la domanda di «Vendi» (SC-62). */
type Step = 'assign' | 'sale'

/** Che cosa si sta facendo nella scheda. Un clic nel negozio, anche sullo stesso ripiano, ricomincia da lì (SC-36). */
interface Doing {
  /** Il clic da cui si è partiti. */
  readonly open: Open
  /** I ripiani scelti; `null` se è tutto. */
  readonly shelves: readonly number[] | null
  readonly step: Step | null
  /** I ripiani a cui si sta dando un prodotto: quelli scelti, o il posto vuoto che si è cliccato. */
  readonly about: readonly number[]
  /** La scheda da cui è partito l'ultimo passo: dice di che cosa si parla. */
  readonly from: ThingPage | null
  /** Il pulsante da cui è partito, se lo si è premuto con la tastiera: tornando è di nuovo scelto. Un numero è un posto vuoto, che intanto può essersi riempito. */
  readonly focus: Step | number | null
}

/** Il riquadro che scorre, in una finestra bassa. */
const scrollerOf = (inside: Element | null): Element | null => inside?.closest('.scrolls') ?? null

/** Che cosa si stava facendo in ogni scheda da cui si è saltati altrove: tornando con il «‹» si ritrova uguale (SC-04). */
const left = new WeakMap<Open, Doing>()

/** La scheda di un arredo: finché è in viaggio la sagoma, poi il pacco da montare, poi l'arredo pronto (SC-59). Cambia da sola. */
export function ThingCard({ of, shelf }: { readonly of: Id; readonly shelf: number | null }) {
  const shop = useShop(), { controls } = shop, { open } = useControls(shop), language = useLanguage(), { thing } = useTexts(cards)
  const [kept, setKept] = useState<Doing | null>(() => left.get(open) ?? null)
  const doing = kept?.open === open ? kept : { open, shelves: shelf === null ? null : [shelf], step: null, about: [], from: null, focus: null }, { step, from, focus } = doing
  const wanted = ({ shelves }: FurniturePage): readonly number[] => doing.shelves ?? shelves.map((_, index) => index + 1)
  // finché la pagina nuova non è arrivata resta quella di prima: fra la scheda e ciò che ne prende il posto non si vede mai un riquadro vuoto
  const { page: last } = useLastPage<ThingPage | AssignPage | SalePage>(shop, step === 'sale' ? { page: 'sale', of } : step === 'assign' ? { page: 'assign', of, shelves: doing.about } : { page: 'furniture', of })
  // si chiedono insieme: la scheda di uno scaffale del retro compare già con ciò che aspetta allo scarico (ME-46), e quella di uno scaffale in
  // sala con il prezzo del suo prodotto e quanti ce ne sono in magazzino; scelto un modulo del retro, il prezzo del suo. Se no crescerebbero un attimo dopo. Si chiedono anche mentre c'è
  // l'elenco, o la domanda: così tornando ci sono già
  const dock = usePage<DockPage>(shop, { page: 'dock' }), behind = last?.page === 'assign' || last?.page === 'sale' ? from : last, shown = behind?.page === 'furniture' && (!isRack(behind.model) || doing.shelves) ? behind : null
  const product = shown?.shelves.length ? shown.shelves[wanted(shown)[0] - 1].product : null
  const { page: goods } = useLastPage<ProductPage | DockPage>(shop, product ? { page: 'product', of: product } : { page: 'dock' })
  const page = last?.page === 'furniture' && (goods === undefined || (isRack(last.model) && dock === undefined)) ? undefined : last
  // che cosa è scelto si decide una volta, appena si sa che cosa c'è sul ripiano cliccato: mentre lo si riempie la scelta non cambia da sola
  if (kept?.open !== open && shelf !== null && page?.page === 'furniture') setKept({ ...doing, shelves: chosenBy(shelf, page.shelves) })
  useEffect(() => { if (kept) left.set(kept.open, kept) }, [kept])
  // a che punto scorreva il riquadro prima dell'ultimo passo
  const box = useRef<HTMLDivElement>(null), before = useRef<{ readonly open: Open; readonly scrolled: number } | null>(null), isCard = page?.page === 'furniture' || page?.page === 'checkout' || page?.page === 'parcel'
  useLayoutEffect(() => {
    const inside = box.current, scroller = scrollerOf(inside)
    if (!inside || !scroller) return
    // l'elenco e la domanda si leggono dall'inizio
    if (!isCard) scroller.scrollTop = 0
    // tornando si ritrova il punto dov'era (SC-05); la prima volta, se in una finestra bassa i ripiani scorrono, quello che si è cliccato si vede subito
    else if (before.current?.open === open) scroller.scrollTop = before.current.scrolled
    else inside.querySelector('li:has([aria-pressed="true"])')?.scrollIntoView({ block: 'nearest' })
  }, [isCard, open])
  useLayoutEffect(() => { if (isCard && typeof focus === 'number') box.current?.querySelector<HTMLElement>(`li[value="${focus}"] button`)?.focus({ preventScroll: true }) }, [isCard, focus])
  const keep = (next: Doing): void => {
    left.set(open, next)
    setKept(next)
  }
  const back = (): void => keep({ ...doing, step: null })
  // Esc torna alla scheda e non la chiude, anche se è premuto prima che l'elenco, o la domanda, sia arrivato
  useKeys('confirm', ({ key }) => {
    if (key !== 'Escape' || !step) return false
    back()
    return true
  })
  useGone(page)
  const checkout = useCheckoutButtons(page?.page === 'checkout' ? page : null, open)
  if (!page) return null

  const name = furnitureName(page, language)
  const start = (next: Step, card: ThingPage, about: readonly number[] = [], button: Step | number = next): void => {
    before.current = { open, scrolled: scrollerOf(box.current)?.scrollTop ?? 0 }
    // dopo un clic del mouse nessun pulsante resta scelto (SC-167)
    keep({ ...doing, step: next, about, from: card, focus: document.activeElement instanceof HTMLButtonElement ? button : null })
  }
  const moving = isCard ? move(page.model, { name: thing.buttons.move, can: page.can.move, does: () => controls.move(page) }) : undefined
  return (
    <Frame
      of={of} name={name} back={isCard ? null : { name, go: back }}
      bottom={page.page === 'assign' ? undefined : page.page === 'sale' ? <SaleChoices page={page} onCancel={back} /> : (
        <Bottom onOver={checkout.onOver}>
          {page.page === 'parcel' && <Build page={page} />}
          {page.page === 'checkout' && <CheckoutActions page={page} layout={checkout.layout} move={moving} />}
          {page.page === 'furniture' && page.shelves.length > 0
            ? <ShelfActions spotsOpen page={page} dock={dock} chosen={wanted(page)} goods={goods?.page === 'product' ? goods : null} takesFocus={focus === 'assign'} onAssign={(about) => start('assign', page, about)} move={moving} />
            : page.page !== 'checkout' && moving && <Actions all={[moving]} />}
          <SellFoot page={page} takesFocus={focus === 'sale'} onClick={() => start('sale', page)} />
        </Bottom>
      )}
    >
      <div ref={box} className="card-tiles">
        {page.page === 'assign' && from?.page === 'furniture' && <AssignList page={page} from={from} onDone={back} />}
        {page.page === 'sale' && <SaleQuestion page={page} paid={from?.paid} />}
        {page.page === 'parcel' && <OnTheWay page={page} />}
        {page.page === 'checkout' && <CheckoutFacts page={page} isSaidBelow={isSaidIn(checkout.layout, page)} />}
        {page.page === 'furniture' && page.shelves.length > 0 && (page.shelves.length === 1 && !isRack(page.model)
          ? <OneShelf page={page} goods={goods?.page === 'product' ? goods : null} />
          : <Shelves model={getFurniture(page.model)} shelves={page.shelves} chosen={wanted(page)} onChoose={(shelves) => keep({ ...doing, shelves: shelves.length === page.shelves.length ? null : shelves, focus: null })} onFill={(empty) => start('assign', page, [empty], empty)} />)}
      </div>
    </Frame>
  )
}

/** Un arredo in viaggio, o ancora da montare: com'è, e quanto manca (SC-59). */
function OnTheWay({ page: { model, says } }: { readonly page: ParcelPage }) {
  return (
    <Tile className="grid grid-cols-[172px_minmax(0,1fr)] items-center gap-4 p-2">
      <Miniature model={model} className="h-26" />
      <b className="strong pr-2 text-[21px] leading-[1.15]">{sayCard(says, useLanguage())}</b>
    </Tile>
  )
}

/** «Monta», appena il pacco è arrivato; mentre lo si monta, chi lo fa (SC-57). */
function Build({ page: { id, coming, can } }: { readonly page: ParcelPage }) {
  const { words, buttons } = useTexts(cards).thing
  return coming ? <OnIt>{words.building}</OnIt> : <OwnerButton command={{ do: 'owner.work', work: { kind: 'build', furniture: id } }} can={can.build}>{buttons.build}</OwnerButton>
}
