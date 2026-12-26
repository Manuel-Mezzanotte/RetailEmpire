'use client'

import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { getFurniture, PAPER_BAGS } from '@/catalog'
import type { Id } from '@/shared/basics'
import type { AssignPage } from '@/shared/pages/assign'
import type { DockPage } from '@/shared/pages/dock'
import type { FurniturePage, ThingPage } from '@/shared/pages/furniture'
import type { ParcelPage } from '@/shared/pages/parcel'
import type { SalePage } from '@/shared/pages/sale'
import type { Saying } from '@/shared/pages/saying'
import { cards, furnitureName, parts } from '@/text'
import { CommandButton } from '../game/command-button'
import type { Open } from '../game/controls'
import { useControls, useLastPage, usePage, useShop } from '../game/shop'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { Choices } from '../parts/choice'
import { AssignList } from './assign-list'
import { OnIt } from './button-row'
import { CheckoutActions } from './checkout-actions'
import { CheckoutFacts } from './checkout-facts'
import { Frame, useGone } from './frame'
import { isCheckout, isRack } from './layout'
import { MoveOrSell } from './move-or-sell'
import { SaleChoices, SaleQuestion } from './sale-question'
import { Says } from './says'
import { ShelfActions } from './shelf-actions'
import { Shelves } from './shelves'

/** Che cosa può prendere il posto della scheda (SC-05): l'elenco di «Assegna prodotto» (SC-61), o la domanda di «Vendi» (SC-62). */
type Step = 'assign' | 'sale'

/** Che cosa si sta facendo nella scheda. Un clic nel negozio, anche sullo stesso ripiano, ricomincia da lì (SC-36). */
interface Doing {
  /** Il clic da cui si è partiti. */
  readonly open: Open
  /** I ripiani scelti; `null` se è tutto. */
  readonly shelves: readonly number[] | null
  readonly step: Step | null
  /** La scheda da cui è partito l'ultimo passo: dice di che cosa si parla. */
  readonly from: ThingPage | null
  /** Il pulsante da cui è partito, se lo si è premuto con la tastiera: tornando è di nuovo scelto. */
  readonly focus: Step | null
}

/** Che cosa si stava facendo in ogni scheda da cui si è saltati altrove: tornando con il «‹» si ritrova uguale (SC-04). */
const left = new WeakMap<Open, Doing>()

/** La scheda di un arredo: finché è in viaggio la sagoma, poi il pacco da montare, poi l'arredo pronto (SC-59). Cambia da sola. */
export function ThingCard({ of, shelf }: { readonly of: Id; readonly shelf: number | null }) {
  const shop = useShop(), { open } = useControls(shop), language = useLanguage(), { cancel } = useTexts(parts).buttons
  const [kept, setKept] = useState<Doing | null>(() => left.get(open) ?? null)
  const doing = kept?.open === open ? kept : { open, shelves: shelf === null ? null : [shelf], step: null, from: null, focus: null }, { step, from } = doing
  const wanted = ({ shelves }: FurniturePage): readonly number[] => doing.shelves ?? shelves.map((_, index) => index + 1)
  // finché la pagina nuova non è arrivata resta quella di prima: fra la scheda e ciò che ne prende il posto non si vede mai un riquadro vuoto
  const { page: last } = useLastPage<ThingPage | AssignPage | SalePage>(shop, step === 'sale' ? { page: 'sale', of } : step && from?.page === 'furniture' ? { page: 'assign', of, shelves: wanted(from) } : { page: 'furniture', of })
  // si chiedono insieme: la scheda di uno scaffale del retro compare già con ciò che aspetta allo scarico (ME-46), e non cresce un attimo dopo
  const dock = usePage<DockPage>(shop, { page: 'dock' }), page = last?.page === 'furniture' && isRack(last.model) && dock === undefined ? undefined : last
  // com'era il riquadro prima dell'ultimo passo: quanto era alto, e a che punto scorreva
  const box = useRef<HTMLDivElement>(null), before = useRef<{ readonly open: Open; readonly tall: number; readonly scrolled: number } | null>(null), isCard = page?.page === 'furniture' || page?.page === 'checkout' || page?.page === 'parcel'
  useLayoutEffect(() => {
    const inside = box.current, card = inside?.closest('section'), was = before.current?.open === open ? before.current : null
    if (!inside?.parentElement || !card) return
    if (isCard) {
      // tornando si ritrova il punto dov'era (SC-05); la prima volta, se in una finestra bassa i ripiani scorrono, quello che si è cliccato si vede subito
      if (was) inside.parentElement.scrollTop = was.scrolled
      else inside.querySelector('li:has([aria-pressed="true"])')?.scrollIntoView({ block: 'nearest' })
      return
    }
    // l'elenco e la domanda si leggono dall'inizio, in un riquadro mai più basso di prima: il secondo clic di un doppio clic non cade sul negozio
    inside.parentElement.scrollTop = 0
    inside.style.minHeight = `${inside.offsetHeight + Math.max(0, (was?.tall ?? 0) - card.offsetHeight)}px`
    return () => { inside.style.minHeight = '' }
  }, [isCard, open])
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
  if (!page) return null

  const start = (next: Step, card: ThingPage): void => {
    before.current = { open, tall: box.current?.closest('section')?.offsetHeight ?? 0, scrolled: box.current?.parentElement?.scrollTop ?? 0 }
    // dopo un clic del mouse nessun pulsante resta scelto (SC-167)
    keep({ ...doing, step: next, from: card, focus: document.activeElement instanceof HTMLButtonElement ? next : null })
  }
  return (
    <Frame
      of={of} name={furnitureName(page, language)}
      bottom={(
        <div className="flex flex-col gap-1.5" onClickCapture={onlyFirst}>
          {page.page === 'assign' && <Choices other={{ text: cancel, onClick: back }} />}
          {page.page === 'sale' && <SaleChoices page={page} onCancel={back} />}
          {page.page === 'parcel' && <Build page={page} />}
          {page.page === 'furniture' && page.shelves.length > 0 && <ShelfActions page={page} dock={dock} chosen={wanted(page)} takesFocus={doing.focus === 'assign'} onAssign={() => start('assign', page)} />}
          {page.page === 'checkout' && <CheckoutActions page={page} />}
          {(page.page === 'furniture' || page.page === 'checkout' || page.page === 'parcel') && <MoveOrSell page={page} takesFocus={doing.focus === 'sale'} onSell={() => start('sale', page)} />}
        </div>
      )}
    >
      <div ref={box} onClickCapture={onlyFirst}>
        {page.page === 'assign' && from?.page === 'furniture' && <AssignList page={page} from={from} onDone={back} />}
        {page.page === 'sale' && <SaleQuestion page={page} />}
        {page.page === 'parcel' && <Says>{page.says}</Says>}
        {page.page === 'checkout' && (
          <div className="flex flex-col gap-3">
            <Says could={[{ code: 'bags.missing' }, { code: 'checkout.unserved', waiting: 99 }]}>{page.says}</Says>
            <CheckoutFacts page={page} />
          </div>
        )}
        {page.page === 'furniture' && (
          <div className="flex flex-col gap-3">
            {/* prima di tutto che cosa succede (SC-56) */}
            <Says could={couldSay(page)}>{page.says}</Says>
            {isCheckout(page.model) ? <CheckoutFacts page={page} /> : page.shelves.length > 0 && <Shelves model={getFurniture(page.model)} shelves={page.shelves} chosen={wanted(page)} onChoose={(shelves) => keep({ ...doing, shelves, focus: null })} />}
          </div>
        )}
      </div>
    </Frame>
  )
}

/**
 * Di un doppio clic vale solo il primo: la scheda e ciò che ne prende il posto si danno il cambio sotto il puntatore, e il secondo premerebbe
 * ciò che è appena comparso. Un prodotto scelto per sbaglio varrebbe subito (SC-06).
 */
function onlyFirst(event: MouseEvent): void {
  if (event.detail > 1) event.stopPropagation()
}

/** «Monta», appena il pacco è arrivato; mentre lo si monta, chi lo fa (SC-57). */
function Build({ page: { id, coming, can } }: { readonly page: ParcelPage }) {
  const { words, buttons } = useTexts(cards).thing
  return coming ? <OnIt>{words.building}</OnIt> : <CommandButton main command={{ do: 'owner.work', work: { kind: 'build', furniture: id } }} can={can.build}>{buttons.build}</CommandButton>
}

/** Ciò che la prima riga può dire finché nessuno cambia un cartellino: il suo posto c'è sempre, e la scheda non si muove. */
function couldSay({ model, shelves }: FurniturePage): readonly Saying[] {
  if (isRack(model)) return [{ code: 'modules.room' }, { code: 'modules.full' }]
  const labels = [...new Set(shelves.flatMap(({ label }) => label ?? []))]
  return labels.length ? [{ code: 'nothing.missing' }, ...labels.map((product): Saying => (product === PAPER_BAGS ? { code: 'bags.missing' } : { code: 'product.missing', product }))] : [{ code: 'shelves.free' }]
}
