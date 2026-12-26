'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import type { CatalogId } from '@/shared/basics'
import type { Command, OwnerWork } from '@/shared/commands'
import type { FurniturePage } from '@/shared/pages/furniture'
import type { Reason } from '@/shared/reasons'
import { cards, sayReason } from '@/text'
import { CommandButton } from '../game/command-button'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { Button } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { useChosenName } from './chosen-name'
import { isRack, together } from './layout'
import { Room } from './room'

interface ShelfActionsProps {
  readonly page: FurniturePage
  readonly chosen: readonly number[]
  readonly onAssign: () => void
  /** Si torna dall'elenco, aperto con la tastiera: si riparte dal suo pulsante. */
  readonly takesFocus: boolean
}

/** Che cosa si è scelto e i suoi pulsanti (SC-59, SC-60). I moduli del magazzino si riempiono da soli: si assegnano e si liberano, e basta. */
export function ShelfActions({ page, chosen, onAssign, takesFocus }: ShelfActionsProps) {
  const { buttons } = useTexts(cards).thing, name = useChosenName(page, chosen), shelves = chosen.map((shelf) => page.shelves[shelf - 1]), place = useRef<HTMLSpanElement>(null)
  const [restock, assign, takeBack, free] = (['restock', 'assign', 'takeBack', 'free'] as const).map((button) => together(shelves, button)), isMissing = (why: Reason | null): boolean => why?.code === 'impossible'
  const work = (kind: 'restock' | 'takeBack'): Command => ({ do: 'owner.work', work: { kind, furniture: page.id, shelves: chosen } satisfies OwnerWork })
  // senza un cartellino non c'è niente da rifornire: la prima cosa da fare è scegliere il prodotto, e allora Invio preme quello
  const isAssignMain = isMissing(restock) && !assign
  useKeys('panel', (event) => enterPresses(event, isAssignMain ? { text: buttons.assign, onClick: onAssign } : undefined))
  useEffect(() => { if (takesFocus) place.current?.querySelector('button')?.focus({ preventScroll: true }) }, [takesFocus])
  const labels = [...new Set(shelves.flatMap(({ label }) => label ?? []))], units = shelves.reduce((sum, one) => sum + Math.max(one.units, one.holds), 0)
  const assigning = !isMissing(assign) && <span ref={place} className="inline-flex"><Button size="small" tone={isAssignMain ? 'main' : 'quiet'} className="text-sm" onClick={onAssign}>{buttons.assign}</Button></span>
  return (
    <div className="flex flex-col gap-1.5">
      {page.shelves.length > 1 && <p className="font-semibold">{name}</p>}
      {isRack(page.model) ? (
        <Row why={free} could={[{ code: 'shelf.neededAt', at: 0 }]}>
          {(reason) => (
            <>
              {assigning}
              <CommandButton size="small" tone="quiet" className="text-sm" command={{ do: 'shelf.assign', furniture: page.id, shelves: chosen, product: null }} can={free} whyIn={reason}>{buttons.free}</CommandButton>
            </>
          )}
        </Row>
      ) : (
        <Row why={restock} could={isMissing(restock) ? [] : couldNotRestock(labels)}>
          {(reason) => <><CommandButton main size="small" className="text-sm" command={work('restock')} can={restock} whyIn={reason}>{buttons.restock}</CommandButton>{assigning}</>}
        </Row>
      )}
      {!isMissing(takeBack) && (
        <Row why={takeBack} could={[{ code: 'takeBack.nothing' }, { code: 'takeBack.noRoom', units }]}>
          {(reason) => <CommandButton size="small" tone="quiet" className="text-sm" command={work('takeBack')} can={takeBack} whyIn={reason}>{buttons.takeBack}</CommandButton>}
        </Row>
      )}
    </div>
  )
}

/** Perché «Rifornisci» potrebbe spegnersi, senza che chi gioca tocchi niente: i ripiani si riempiono, la merce nel retro finisce, dell'altra è in viaggio. */
const couldNotRestock = (labels: readonly CatalogId[]): readonly Reason[] =>
  [{ code: 'restock.full' }, ...labels.flatMap((product): Reason[] => [{ code: 'restock.nothing', product }, { code: 'restock.nothing', product, arrives: 0 }])]

interface RowProps {
  readonly why: Reason | null
  /** I motivi che qui si possono leggere: il loro posto c'è anche quando i pulsanti sono accesi. */
  readonly could: readonly Reason[]
  readonly children: (reason: string) => ReactNode
}
/** Uno o due pulsanti e, sotto, perché uno è spento (SC-10): l'altro è sempre acceso. */
function Row({ why, could, children }: RowProps) {
  const id = useId(), language = useLanguage(), say = (reason: Reason): string => (reason.code === 'impossible' ? '' : sayReason(reason, language))
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex flex-wrap gap-2">{children(id)}</div>
      {could.length > 0 && <p id={id} className="text-sm text-muted-foreground"><Room sentences={could.map(say)}>{why && say(why)}</Room></p>}
    </div>
  )
}
