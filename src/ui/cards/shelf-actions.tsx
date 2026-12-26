'use client'

import { useEffect, useRef } from 'react'
import type { CatalogId } from '@/shared/basics'
import type { Command, OwnerWork } from '@/shared/commands'
import type { FurniturePage } from '@/shared/pages/furniture'
import type { Reason } from '@/shared/reasons'
import { cards, type SpokenReason } from '@/text'
import { CommandButton } from '../game/command-button'
import { useKeys } from '../keys'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { ButtonRow, OnIt } from './button-row'
import { useChosenName } from './chosen-name'
import { isRack, together } from './layout'
import { Linked } from './linked'

interface ShelfActionsProps {
  readonly page: FurniturePage
  readonly chosen: readonly number[]
  readonly onAssign: () => void
  /** Si torna dall'elenco, aperto con la tastiera: si riparte dal suo pulsante. */
  readonly takesFocus: boolean
}

/** Così «Assegna prodotto» e «Riporta in magazzino» stanno su una riga anche nella scheda di una finestra da 1280. */
const NARROW = 'px-2.5 text-sm'

/** Che cosa si è scelto e i suoi pulsanti (SC-59, SC-60). I moduli del magazzino si riempiono da soli: si assegnano e si liberano, e basta. */
export function ShelfActions({ page, chosen, onAssign, takesFocus }: ShelfActionsProps) {
  const { buttons, words } = useTexts(cards).thing, name = useChosenName(page, chosen), shelves = chosen.map((shelf) => page.shelves[shelf - 1]), place = useRef<HTMLSpanElement>(null)
  const [restock, assign, takeBack, free] = (['restock', 'assign', 'takeBack', 'free'] as const).map((button) => together(shelves, button)), isMissing = (why: Reason | null): boolean => why?.code === 'impossible'
  const work = (kind: 'restock' | 'takeBack'): Command => ({ do: 'owner.work', work: { kind, furniture: page.id, shelves: chosen } satisfies OwnerWork })
  // senza un cartellino non c'è niente da rifornire: la prima cosa da fare è scegliere il prodotto, e allora Invio preme quello
  const isAssignMain = isMissing(restock) && !assign
  useKeys('panel', (event) => enterPresses(event, isAssignMain ? { text: buttons.assign, onClick: onAssign } : undefined))
  useEffect(() => { if (takesFocus) place.current?.querySelector('button')?.focus({ preventScroll: true }) }, [takesFocus])
  const labels = [...new Set(shelves.flatMap(({ label }) => label ?? []))], units = shelves.reduce((sum, one) => sum + Math.max(one.units, one.holds), 0)
  const assigning = !isMissing(assign) && <span ref={place} className="inline-flex"><Button size="small" tone={isAssignMain ? 'main' : 'quiet'} className={NARROW} onClick={onAssign}>{buttons.assign}</Button></span>
  return (
    <div className="flex flex-col gap-1.5">
      {/* in una scheda stretta la scritta è più piccola: così sta quasi sempre su una riga */}
      {page.shelves.length > 1 && <div className="font-semibold max-xl:text-sm"><Linked product={shelves.length === 1 ? shelves[0].product : null}>{name}</Linked></div>}
      {isRack(page.model) ? (
        <ButtonRow why={free} could={[{ code: 'shelf.neededAt', at: 0 }]}>
          {(reason) => (
            <>
              {assigning}
              <CommandButton size="small" tone="quiet" className="text-sm" command={{ do: 'shelf.assign', furniture: page.id, shelves: chosen, product: null }} can={free} whyIn={reason}>{buttons.free}</CommandButton>
            </>
          )}
        </ButtonRow>
      ) : (
        <>
          {!isMissing(restock) && (
            <ButtonRow why={page.coming ? null : restock} could={couldNotRestock(labels)}>
              {(reason) => page.coming ? <OnIt isSmall>{words.bringing}</OnIt> : <CommandButton main size="small" className="text-sm" command={work('restock')} can={restock} whyIn={reason}>{buttons.restock}</CommandButton>}
            </ButtonRow>
          )}
          {!(isMissing(assign) && isMissing(takeBack)) && (
            <ButtonRow why={takeBack} could={isMissing(takeBack) ? [] : [{ code: 'takeBack.nothing' }, { code: 'takeBack.noRoom', units }]}>
              {(reason) => <>{assigning}<CommandButton size="small" tone="quiet" className={NARROW} command={work('takeBack')} can={takeBack} whyIn={reason}>{buttons.takeBack}</CommandButton></>}
            </ButtonRow>
          )}
        </>
      )}
    </div>
  )
}

/** Perché «Rifornisci» potrebbe spegnersi, senza che chi gioca tocchi niente: i ripiani si riempiono, la merce nel retro finisce, dell'altra è in viaggio. */
const couldNotRestock = (labels: readonly CatalogId[]): readonly SpokenReason[] =>
  [{ code: 'restock.full' }, ...labels.flatMap((product): SpokenReason[] => [{ code: 'restock.nothing', product }, { code: 'restock.nothing', product, arrives: 0 }])]
