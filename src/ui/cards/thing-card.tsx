'use client'

import { UserRound } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { getFurniture, PAPER_BAGS } from '@/catalog'
import type { Cents, Id } from '@/shared/basics'
import type { AssignPage } from '@/shared/pages/assign'
import type { FurniturePage, ThingPage } from '@/shared/pages/furniture'
import type { ParcelPage } from '@/shared/pages/parcel'
import type { Saying } from '@/shared/pages/saying'
import { cards, furnitureName, parts, sayCard } from '@/text'
import { CommandButton } from '../game/command-button'
import type { Open } from '../game/controls'
import { useControls, useLastPage, useShop } from '../game/shop'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { Button } from '../parts/button'
import { Card } from '../parts/card'
import { Choices } from '../parts/choice'
import { Icon } from '../parts/icon'
import { AssignList } from './assign-list'
import { isRack } from './layout'
import { Room } from './room'
import { ShelfActions } from './shelf-actions'
import { Shelves } from './shelves'

/** Che cosa si sta facendo nella scheda. Un clic nel negozio, anche sullo stesso ripiano, ricomincia da lì (SC-36). */
interface Doing {
  /** Il clic da cui si è partiti. */
  readonly open: Open
  /** I ripiani scelti; `null` se è tutto. */
  readonly shelves: readonly number[] | null
  /** Se si sta scegliendo un prodotto nell'elenco. */
  readonly isAssigning: boolean
  /** L'elenco si è aperto con la tastiera: tornando, il pulsante da cui si è partiti è di nuovo scelto. */
  readonly byKeyboard: boolean
}

/** La scheda di un arredo: finché è in viaggio la sagoma, poi il pacco da montare, poi l'arredo pronto (SC-59). Cambia da sola. */
export function ThingCard({ of, shelf }: { readonly of: Id; readonly shelf: number | null }) {
  const shop = useShop(), { controls } = shop, { open } = useControls(shop), language = useLanguage(), { cancel } = useTexts(parts).buttons
  const [kept, keep] = useState<Doing | null>(null), doing = kept?.open === open ? kept : { open, shelves: shelf === null ? null : [shelf], isAssigning: false, byKeyboard: false }
  // la scheda da cui si è aperto l'elenco: dice di che cosa si parla
  const [from, setFrom] = useState<FurniturePage | null>(null), wanted = ({ shelves }: FurniturePage): readonly number[] => doing.shelves ?? shelves.map((_, index) => index + 1)
  // finché la pagina nuova non è arrivata resta quella di prima: fra la scheda e l'elenco non si vede mai un riquadro vuoto
  const { page } = useLastPage<ThingPage | AssignPage>(shop, doing.isAssigning && from ? { page: 'assign', of, shelves: wanted(from) } : { page: 'furniture', of })
  const box = useRef<HTMLDivElement>(null), top = useRef(0), isList = page?.page === 'assign'
  // l'elenco si legge dall'inizio; tornando si ritrova il punto dov'era (SC-05)
  useLayoutEffect(() => { if (box.current?.parentElement) box.current.parentElement.scrollTop = isList ? 0 : top.current }, [isList])
  const back = (): void => keep({ ...doing, isAssigning: false })
  // Esc chiude l'elenco e non la scheda, anche se è premuto prima che l'elenco sia arrivato
  useKeys('confirm', ({ key }) => {
    if (key !== 'Escape' || !doing.isAssigning) return false
    back()
    return true
  })
  // la cosa non c'è più: la sua scheda si chiude (SC-37)
  useEffect(() => { if (page === null) controls.close() }, [page, controls])
  if (!page) return null

  const assign = (card: FurniturePage): void => {
    top.current = box.current?.parentElement?.scrollTop ?? 0
    setFrom(card)
    // dopo un clic del mouse nessun pulsante resta scelto (SC-167)
    keep({ ...doing, isAssigning: true, byKeyboard: document.activeElement instanceof HTMLButtonElement })
  }
  return (
    <Card
      name={furnitureName(page, language)} onFind={() => controls.flyTo({ furniture: of })} onClose={() => controls.close()}
      bottom={page.page !== 'parcel' && (
        <div className="flex flex-col gap-1.5" onClickCapture={onlyFirst}>
          {page.page === 'assign' && <Choices other={{ text: cancel, onClick: back }} />}
          {page.page === 'furniture' && page.shelves.length > 0 && <ShelfActions page={page} chosen={wanted(page)} takesFocus={doing.byKeyboard} onAssign={() => assign(page)} />}
          {page.page === 'furniture' && <Paid>{page.paid}</Paid>}
        </div>
      )}
    >
      <div ref={box} onClickCapture={onlyFirst}>
        {page.page === 'assign' && from && <AssignList page={page} from={from} onDone={back} />}
        {page.page === 'furniture' && (
          <div className="flex flex-col gap-3">
            <Now page={page} />
            {page.shelves.length > 0 && <Shelves model={getFurniture(page.model)} shelves={page.shelves} chosen={wanted(page)} onChoose={(shelves) => keep({ ...doing, shelves, byKeyboard: false })} />}
          </div>
        )}
        {page.page === 'parcel' && <Parcel page={page} />}
      </div>
    </Card>
  )
}

/**
 * Di un doppio clic vale solo il primo: l'elenco e la scheda si danno il cambio sotto il puntatore, e il secondo premerebbe ciò che è appena
 * comparso. Un prodotto scelto per sbaglio varrebbe subito (SC-06).
 */
function onlyFirst(event: MouseEvent): void {
  if (event.detail > 1) event.stopPropagation()
}

/** Un arredo in viaggio o da montare. */
function Parcel({ page }: { readonly page: ParcelPage }) {
  const { words, buttons } = useTexts(cards).thing, language = useLanguage()
  return (
    <div className="flex flex-col gap-3">
      <p className="font-semibold">{sayCard(page.says, language)}</p>
      {/* è alta come il pulsante di cui prende il posto: premendolo la scheda non si muove */}
      {page.coming && <p className="flex items-center gap-2 border border-transparent py-1.5"><span className="text-primary"><Icon of={UserRound} /></span>{words.building}</p>}
      <CommandButton main command={{ do: 'owner.work', work: { kind: 'build', furniture: page.id } }} can={page.can.build}>{buttons.build}</CommandButton>
      <Paid>{page.paid}</Paid>
    </div>
  )
}

/** Prima di tutto che cosa succede (SC-56), poi chi se ne occupa (SC-57). Cambiano da sole, e il loro posto c'è sempre. */
function Now({ page }: { readonly page: FurniturePage }) {
  const { words } = useTexts(cards).thing, language = useLanguage()
  return (
    <div className="flex flex-col gap-1">
      <p className="font-semibold"><Room sentences={couldSay(page).map((says) => sayCard(says, language))}>{sayCard(page.says, language)}</Room></p>
      {page.shelves.some(({ can }) => can.restock?.code !== 'impossible') && (
        <p className="flex gap-2">
          <span className={page.coming ? 'mt-0.75 text-primary' : 'invisible'}><Icon of={UserRound} /></span>
          <Room sentences={[words.bringing]}>{page.coming && words.bringing}</Room>
        </p>
      )}
    </div>
  )
}
/** Ciò che la prima riga può dire finché nessuno cambia un cartellino. */
function couldSay({ model, shelves }: FurniturePage): readonly Saying[] {
  if (isRack(model)) return [{ code: 'modules.room' }, { code: 'modules.full' }]
  const labels = [...new Set(shelves.flatMap(({ label }) => label ?? []))]
  return labels.length ? [{ code: 'nothing.missing' }, ...labels.map((product): Saying => (product === PAPER_BAGS ? { code: 'bags.missing' } : { code: 'product.missing', product }))] : [{ code: 'shelves.free' }]
}

/** I numeri: in fondo, dopo i pulsanti (SC-54). */
function Paid({ children: paid }: { readonly children: Cents }) {
  return <p className="text-sm text-muted-foreground">{useTexts(cards).thing.words.paid({ paid })}</p>
}

/** Al posto di una scheda che si è rotta (SC-193): si chiude come le altre, e si può riprovare. */
export function BrokenCard({ of, onRetry }: { readonly of: Id; readonly onRetry: () => void }) {
  const { controls } = useShop(), { words, buttons } = useTexts(parts)
  return (
    <Card name={words.pageBroken} onFind={() => controls.flyTo({ furniture: of })} onClose={() => controls.close()}>
      <Button onClick={onRetry}>{buttons.retry}</Button>
    </Card>
  )
}
