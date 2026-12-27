'use client'

import { useLayoutEffect, useRef } from 'react'
import { getFurniture, getGoods } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { DockPage } from '@/shared/pages/dock'
import type { ShelfCard } from '@/shared/pages/furniture'
import type { Rack } from '@/shared/pages/stockroom'
import type { Reason } from '@/shared/reasons'
import { cards, type SpokenReason } from '@/text'
import { CommandButton } from '../game/command-button'
import { useKeys } from '../keys'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { AtDock } from './at-dock'
import { ButtonRow, OnIt } from './button-row'
import { useChosenName } from './chosen-name'
import { isCheckout, isRack, together } from './layout'
import { Linked } from './linked'

interface ShelfActionsProps {
  /** La scheda di un arredo, o uno scaffale del retro nel tablet (SC-81). `coming`: ci sta già portando la merce (SC-57). */
  readonly page: Rack & { readonly coming?: boolean }
  /** Ciò che aspetta allo scarico: si legge fra i pulsanti di uno scaffale del retro (ME-46). */
  readonly dock?: DockPage | null
  readonly chosen: readonly number[]
  readonly onAssign: () => void
  /** Si torna dall'elenco, aperto con la tastiera: si riparte dal suo pulsante. */
  readonly takesFocus: boolean
}

/** Così «Assegna prodotto» e «Riporta in magazzino» stanno su una riga anche nella scheda di una finestra da 1280. */
const NARROW = 'px-2.5 text-sm'
const isMissing = (why: Reason | null): boolean => why?.code === 'impossible'

/** Che cosa si è scelto e i suoi pulsanti (SC-59, SC-60). */
export function ShelfActions(props: ShelfActionsProps) {
  const { page, chosen } = props, name = useChosenName(page, chosen), shelves = chosen.map((shelf) => page.shelves[shelf - 1])
  return (
    <div className="flex flex-col gap-1.5">
      {/* in una scheda stretta la scritta è più piccola: così sta quasi sempre su una riga */}
      {page.shelves.length > 1 && <div className="font-semibold max-xl:text-sm"><Linked product={shelves.length === 1 ? shelves[0].product : shelves[0].label}>{name}</Linked></div>}
      {isRack(page.model) ? <Modules key={page.id} {...props} shelves={shelves} /> : <OnShow {...props} shelves={shelves} />}
    </div>
  )
}

interface ActionsProps extends ShelfActionsProps { readonly shelves: readonly ShelfCard[] }

interface RestockProps extends Pick<ShelfActionsProps, 'page' | 'chosen'> {
  /** È la mossa che ci si aspetta: è verde, e la preme anche Invio (SC-165). */
  readonly isMain: boolean
}
/** «Rifornisci»; mentre lo si fa, la riga che lo dice (SC-57). */
export function Restock({ page, chosen, isMain }: RestockProps) {
  const { thing: { buttons, words }, checkout } = useTexts(cards), shelves = chosen.map((shelf) => page.shelves[shelf - 1]), restock = together(shelves, 'restock')
  if (isMissing(restock)) return null
  return (
    <ButtonRow why={page.coming ? null : restock} could={couldNotRestock(shelves)}>
      {(reason) => page.coming
        ? <OnIt isSmall>{isCheckout(page.model) ? checkout.words.bringing : words.bringing}</OnIt>
        : <CommandButton main={isMain} tone={isMain ? 'main' : 'quiet'} size="small" className="text-sm" command={{ do: 'owner.work', work: { kind: 'restock', furniture: page.id, shelves: chosen } }} can={restock} whyIn={reason}>{buttons.restock}</CommandButton>}
    </ButtonRow>
  )
}

/** Un arredo che espone: si rifornisce, si assegna, si riporta indietro. */
function OnShow({ page, chosen, shelves, onAssign, takesFocus }: ActionsProps) {
  const { buttons } = useTexts(cards).thing, [restock, assign, takeBack] = (['restock', 'assign', 'takeBack'] as const).map((button) => together(shelves, button))
  const units = shelves.reduce((sum, one) => sum + Math.max(one.units, one.holds), 0)
  return (
    <>
      <Restock page={page} chosen={chosen} isMain />
      {!(isMissing(assign) && isMissing(takeBack)) && (
        <ButtonRow why={takeBack} could={isMissing(takeBack) ? [] : [{ code: 'takeBack.nothing' }, { code: 'takeBack.noRoom', units }, ...couldNeedRack(shelves.flatMap(({ product, label }) => [product, label]))]}>
          {(reason) => (
            <>
              {/* senza un cartellino non c'è niente da rifornire: la prima cosa da fare è scegliere il prodotto, e allora Invio preme quello */}
              {!isMissing(assign) && <Assign isMain={isMissing(restock) && !assign} takesFocus={takesFocus} onClick={onAssign} />}
              <CommandButton size="small" tone="quiet" className={NARROW} command={{ do: 'owner.work', work: { kind: 'takeBack', furniture: page.id, shelves: chosen } }} can={takeBack} whyIn={reason}>{buttons.takeBack}</CommandButton>
            </>
          )}
        </ButtonRow>
      )}
    </>
  )
}

/** Uno scaffale del retro: i suoi moduli si riempiono da soli alla consegna. Si assegnano e si liberano, e ciò che aspetta allo scarico si porta dentro. */
function Modules({ page, dock, chosen, shelves, onAssign, takesFocus }: ActionsProps) {
  const { buttons } = useTexts(cards).thing, [assign, free] = (['assign', 'free'] as const).map((button) => together(shelves, button))
  // il prodotto di ciò che si è scelto è allo scarico: la mossa che ci si aspetta è mandare a prenderlo (ME-46)
  const isWaited = !!dock && !dock.can.store && shelves.some(({ label }) => label !== null && dock.crates.some((crate) => crate?.product === label))
  return (
    <>
      <ButtonRow why={free} could={[{ code: 'shelf.neededAt', at: 0 }]}>
        {(reason) => (
          <>
            {!isMissing(assign) && <Assign isMain={!assign && !isWaited && !dock?.coming} takesFocus={takesFocus} onClick={onAssign} />}
            <CommandButton size="small" tone="quiet" className="text-sm" command={{ do: 'shelf.assign', furniture: page.id, shelves: chosen, product: null }} can={free} whyIn={reason}>{buttons.free}</CommandButton>
          </>
        )}
      </ButtonRow>
      {dock && <AtDock page={dock} isMain={isWaited} here={getFurniture(page.model).keeps} />}
    </>
  )
}

/** «Assegna prodotto». Quando è la prima cosa da fare lo preme anche Invio (SC-165). */
function Assign({ isMain, takesFocus, onClick }: { readonly isMain: boolean; readonly takesFocus: boolean; readonly onClick: () => void }) {
  const { assign } = useTexts(cards).thing.buttons, place = useRef<HTMLSpanElement>(null)
  useKeys('panel', (event) => enterPresses(event, isMain ? { text: assign, onClick } : undefined))
  useLayoutEffect(() => { if (takesFocus) place.current?.querySelector('button')?.focus({ preventScroll: true }) }, [takesFocus])
  return <span ref={place} className="inline-flex"><Button size="small" tone={isMain ? 'main' : 'quiet'} className={NARROW} onClick={onClick}>{assign}</Button></span>
}

/** Ciò che torna indietro potrebbe non avere nel retro uno scaffale fatto per lui. */
const couldNeedRack = (products: readonly (CatalogId | null)[]): readonly SpokenReason[] =>
  [...new Set(products)].flatMap((product): SpokenReason[] => (product ? [{ code: 'rack.needed', product, keeps: getGoods(product).keeps }] : []))

/**
 * Perché «Rifornisci» potrebbe spegnersi, senza che chi gioca tocchi niente: i ripiani si riempiono, la merce nel retro finisce, dell'altra è in
 * viaggio o aspetta sul camion; e quella di prima, se il cartellino è cambiato, non ha dove tornare.
 */
const couldNotRestock = (shelves: readonly ShelfCard[]): readonly SpokenReason[] => [
  { code: 'restock.full' }, ...couldNeedRack(shelves.flatMap(({ product, label }) => (label && product !== label ? [product] : []))),
  ...[...new Set(shelves.flatMap(({ label }) => label ?? []))].flatMap((product): SpokenReason[] => [{ code: 'restock.nothing', product }, { code: 'restock.nothing', product, arrives: 0 }, { code: 'restock.aboard', product }]),
]
